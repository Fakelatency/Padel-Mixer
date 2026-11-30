import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUserWithRole } from '@/lib/admin';
import { ensureDefaultClub } from '@/lib/tenant';

/**
 * GET /api/admin/bootstrap
 * Checks current auth status, club admin status, and whether the club already has an owner.
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const club = await ensureDefaultClub(searchParams.get('clubSlug'));
    const user = await getAuthUserWithRole();

    const ownerCount = await prisma.clubMember.count({
        where: { clubId: club.id, role: 'owner' },
    });

    let isClubAdmin = false;
    let clubRole: string | null = null;

    if (user) {
        if (user.role === 'admin') {
            isClubAdmin = true;
            clubRole = 'owner';
        } else {
            const m = await prisma.clubMember.findUnique({
                where: { clubId_userId: { clubId: club.id, userId: user.id } },
            });
            if (m && ['owner', 'admin'].includes(m.role)) {
                isClubAdmin = true;
                clubRole = m.role;
            }
        }
    }

    return NextResponse.json({
        authenticated: Boolean(user),
        user,
        club: { id: club.id, slug: club.slug, name: club.name },
        hasOwner: ownerCount > 0,
        isClubAdmin,
        clubRole,
    });
}

/**
 * POST /api/admin/bootstrap
 * Claims initial 'owner' role for the active club if the club has no owner yet.
 */
export async function POST(req: NextRequest) {
    const user = await getAuthUserWithRole();
    if (!user) {
        return NextResponse.json({ error: 'Zaloguj się najpierw, aby przejąć klub.' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const club = await ensureDefaultClub(body.clubSlug);

    const existingOwner = await prisma.clubMember.findFirst({
        where: { clubId: club.id, role: 'owner' },
    });

    if (existingOwner && existingOwner.userId !== user.id && user.role !== 'admin') {
        return NextResponse.json(
            { error: 'Ten klub ma już przypisanego właściciela.' },
            { status: 403 }
        );
    }

    await prisma.clubMember.upsert({
        where: { clubId_userId: { clubId: club.id, userId: user.id } },
        update: { role: 'owner' },
        create: { clubId: club.id, userId: user.id, role: 'owner' },
    });

    return NextResponse.json({ ok: true, clubId: club.id, role: 'owner' });
}
