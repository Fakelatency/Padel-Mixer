import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireClubAdmin } from '@/lib/admin';

export async function PATCH(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const body = await req.json();
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    const { id } = await context.params;

    // Update a single registration inside the event
    if (body.registrationId) {
        const reg = await prisma.eventRegistration.update({
            where: { id: body.registrationId },
            data: {
                status: body.registrationStatus ?? undefined,
                paymentStatus: body.paymentStatus ?? undefined,
            },
        });
        return NextResponse.json({ ok: true, registration: reg });
    }

    const updated = await prisma.clubEvent.update({
        where: { id },
        data: {
            title: body.title ?? undefined,
            type: body.type ?? undefined,
            startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
            maxParticipants: body.maxParticipants !== undefined ? Number(body.maxParticipants) : undefined,
            entryFee: body.entryFee !== undefined ? Number(body.entryFee) : undefined,
            status: body.status ?? undefined,
        },
    });

    return NextResponse.json({ ok: true, event: updated });
}

export async function DELETE(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const { id } = await context.params;
    await prisma.clubEvent.delete({ where: { id } });
    return NextResponse.json({ ok: true });
}
