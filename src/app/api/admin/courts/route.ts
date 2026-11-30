import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireClubAdmin } from '@/lib/admin';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const courts = await prisma.court.findMany({
        where: { clubId: authResult.club.id },
        orderBy: { name: 'asc' },
    });
    return NextResponse.json({ courts });
}

export async function POST(req: NextRequest) {
    const body = await req.json();
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    if (body.action === 'block_slot') {
        const startsAt = new Date(body.startsAt);
        const endsAt = body.endsAt ? new Date(body.endsAt) : new Date(startsAt.getTime() + 60 * 60_000);
        const booking = await prisma.courtBooking.create({
            data: {
                courtId: body.courtId,
                playerName: body.reason || 'Blokada techniczna / Turniej',
                startsAt,
                endsAt,
                pricePln: 0,
                status: 'blocked',
                paymentStatus: 'paid_club',
            },
        });
        return NextResponse.json({ ok: true, booking }, { status: 201 });
    }

    const court = await prisma.court.create({
        data: {
            clubId: authResult.club.id,
            name: body.name || 'Nowy Kort',
            surface: body.surface || 'Mondo',
            isIndoor: body.isIndoor !== undefined ? Boolean(body.isIndoor) : true,
            priceDay: Number(body.priceDay) || 70,
            pricePeak: Number(body.pricePeak) || 140,
            priceWeekend: Number(body.priceWeekend) || 100,
        },
    });
    return NextResponse.json({ ok: true, court }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
    const body = await req.json();
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    const court = await prisma.court.update({
        where: { id: body.id },
        data: {
            name: body.name ?? undefined,
            surface: body.surface ?? undefined,
            priceDay: body.priceDay !== undefined ? Number(body.priceDay) : undefined,
            pricePeak: body.pricePeak !== undefined ? Number(body.pricePeak) : undefined,
            priceWeekend: body.priceWeekend !== undefined ? Number(body.priceWeekend) : undefined,
            isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        },
    });
    return NextResponse.json({ ok: true, court });
}

export async function DELETE(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    await prisma.court.delete({ where: { id } });
    return NextResponse.json({ ok: true });
}
