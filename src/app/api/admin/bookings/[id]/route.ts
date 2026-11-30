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
    const booking = await prisma.courtBooking.update({
        where: { id },
        data: {
            status: body.status ?? undefined,
            paymentStatus: body.paymentStatus ?? undefined,
        },
    });
    return NextResponse.json({ ok: true, booking });
}

export async function DELETE(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const { id } = await context.params;
    await prisma.courtBooking.delete({ where: { id } });
    return NextResponse.json({ ok: true });
}
