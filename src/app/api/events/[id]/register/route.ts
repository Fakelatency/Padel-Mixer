import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendClubWhatsappNotification } from '@/lib/integrations/whatsapp';

export async function POST(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const body = await req.json();

        if (!body.playerName) {
            return NextResponse.json({ error: 'playerName is required' }, { status: 400 });
        }

        const event = await prisma.clubEvent.findUnique({
            where: { id },
            include: {
                registrations: { where: { status: 'confirmed' } },
            },
        });

        if (!event) {
            return NextResponse.json({ error: 'Event not found' }, { status: 404 });
        }

        const isFull = event.registrations.length >= event.maxParticipants;
        const status = isFull ? 'waitlist' : 'confirmed';

        const registration = await prisma.eventRegistration.create({
            data: {
                eventId: event.id,
                userId: body.userId || null,
                playerName: body.playerName,
                playerEmail: body.playerEmail || null,
                playerPhone: body.playerPhone || null,
                status,
                paymentStatus: event.entryFee > 0 ? 'unpaid' : 'paid_club',
            },
        });

        if (!isFull && event.registrations.length + 1 >= event.maxParticipants) {
            await prisma.clubEvent.update({
                where: { id: event.id },
                data: { status: 'full' },
            });
        }

        await sendClubWhatsappNotification(
            event.clubId,
            'event_reg',
            `📅 Nowy zapis na „${event.title}”: ${body.playerName} (${isFull ? 'lista rezerwowa' : 'potwierdzony'}, ${event.registrations.length + 1}/${event.maxParticipants}).`
        ).catch(() => {});

        return NextResponse.json({ registration, waitlisted: isFull }, { status: 201 });
    } catch (error) {
        console.error('[POST /api/events/[id]/register]', error);
        return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
    }
}
