import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultClub, resolveTenant } from '@/lib/tenant';
import { sendClubWhatsappNotification } from '@/lib/integrations/whatsapp';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = await resolveTenant(searchParams.get('clubSlug'));
        if (!tenant.id) return NextResponse.json({ courts: [], bookings: [] });

        const courts = await prisma.court.findMany({
            where: { clubId: tenant.id, isActive: true },
            orderBy: { name: 'asc' },
        });

        const dateParam = searchParams.get('date');
        const dayStart = dateParam ? new Date(`${dateParam}T00:00:00`) : new Date();
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart);
        dayEnd.setHours(23, 59, 59, 999);

        const bookings = await prisma.courtBooking.findMany({
            where: {
                court: { clubId: tenant.id },
                startsAt: { gte: dayStart, lte: dayEnd },
                status: { not: 'cancelled' },
            },
            orderBy: { startsAt: 'asc' },
        });

        return NextResponse.json({ courts, bookings });
    } catch (error) {
        console.error('[GET /api/bookings]', error);
        return NextResponse.json({ error: 'Failed to load bookings' }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const club = await ensureDefaultClub(body.clubSlug);

        if (body.action === 'seed_courts') {
            const count = await prisma.court.count({ where: { clubId: club.id } });
            if (count === 0) {
                await prisma.court.createMany({
                    data: Array.from({ length: 5 }, (_, i) => ({
                        clubId: club.id,
                        name: `Kort ${i + 1} (Mondo)`,
                        surface: 'Mondo',
                        isIndoor: true,
                        priceDay: 70,
                        pricePeak: 140,
                        priceWeekend: 100,
                    })),
                });
            }
            return NextResponse.json({ ok: true });
        }

        if (!body.courtId || !body.startsAt || !body.playerName) {
            return NextResponse.json({ error: 'courtId, startsAt, and playerName are required' }, { status: 400 });
        }

        const startsAt = new Date(body.startsAt);
        const endsAt = body.endsAt ? new Date(body.endsAt) : new Date(startsAt.getTime() + 60 * 60_000);

        const overlap = await prisma.courtBooking.findFirst({
            where: {
                courtId: body.courtId,
                status: { not: 'cancelled' },
                startsAt: { lt: endsAt },
                endsAt: { gt: startsAt },
            },
        });

        if (overlap) {
            return NextResponse.json({ error: 'Wybrany termin jest już zajęty' }, { status: 409 });
        }

        const court = await prisma.court.findUnique({ where: { id: body.courtId } });
        if (!court) {
            return NextResponse.json({ error: 'Court not found' }, { status: 404 });
        }

        const isWeekend = startsAt.getDay() === 0 || startsAt.getDay() === 6;
        const isPeak = startsAt.getHours() >= 15;
        const pricePln = isWeekend ? court.priceWeekend : isPeak ? court.pricePeak : court.priceDay;

        const booking = await prisma.courtBooking.create({
            data: {
                courtId: court.id,
                playerName: body.playerName,
                playerEmail: body.playerEmail || null,
                startsAt,
                endsAt,
                pricePln,
                status: 'confirmed',
                paymentStatus: body.payOnline ? 'unpaid' : 'paid_club',
            },
        });

        await sendClubWhatsappNotification(
            club.id,
            'booking',
            `🎾 Nowa rezerwacja: ${court.name}, ${startsAt.toLocaleDateString('pl-PL')} ${startsAt.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} — ${body.playerName} (${pricePln} zł).`
        ).catch(() => {});

        return NextResponse.json({ booking }, { status: 201 });
    } catch (error) {
        console.error('[POST /api/bookings]', error);
        return NextResponse.json({ error: 'Booking failed' }, { status: 500 });
    }
}
