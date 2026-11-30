import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireClubAdmin } from '@/lib/admin';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const members = await prisma.clubMember.findMany({
        where: { clubId: authResult.club.id },
        include: {
            user: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({ members });
}

export async function POST(req: NextRequest) {
    const body = await req.json();
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    const email = String(body.email || '').trim().toLowerCase();
    const role = ['owner', 'admin', 'player'].includes(body.role) ? body.role : 'admin';

    const targetUser = await prisma.user.findUnique({ where: { email } });
    if (!targetUser) {
        return NextResponse.json(
            { error: 'Nie znaleziono użytkownika o tym adresie email (musi najpierw założyć konto).' },
            { status: 404 }
        );
    }

    const member = await prisma.clubMember.upsert({
        where: { clubId_userId: { clubId: authResult.club.id, userId: targetUser.id } },
        update: { role },
        create: { clubId: authResult.club.id, userId: targetUser.id, role },
        include: { user: { select: { id: true, name: true, email: true, role: true } } },
    });

    return NextResponse.json({ ok: true, member }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
    const body = await req.json();
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    if (!body.memberId || !['owner', 'admin', 'player'].includes(body.role)) {
        return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
    }

    const updated = await prisma.clubMember.update({
        where: { id: body.memberId },
        data: { role: body.role },
        include: { user: { select: { id: true, name: true, email: true, role: true } } },
    });

    return NextResponse.json({ ok: true, member: updated });
}

export async function DELETE(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const memberId = searchParams.get('memberId');
    if (!memberId) return NextResponse.json({ error: 'memberId required' }, { status: 400 });

    await prisma.clubMember.delete({ where: { id: memberId } });
    return NextResponse.json({ ok: true });
}
