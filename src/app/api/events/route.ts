import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultClub, resolveTenant } from '@/lib/tenant';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = await resolveTenant(searchParams.get('clubSlug'));
        if (!tenant.id) {
            return NextResponse.json({ events: [] });
        }

        const events = await prisma.clubEvent.findMany({
            where: { clubId: tenant.id },
            orderBy: { startsAt: 'asc' },
            include: {
                registrations: {
                    where: { status: { not: 'cancelled' } },
                    orderBy: { createdAt: 'asc' },
                },
            },
        });

        return NextResponse.json({ events });
    } catch (error) {
        console.error('[GET /api/events]', error);
        return NextResponse.json({ error: 'Failed to load events' }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const club = await ensureDefaultClub(body.clubSlug);

        if (!body.title || !body.startsAt) {
            return NextResponse.json({ error: 'Title and startsAt are required' }, { status: 400 });
        }

        const event = await prisma.clubEvent.create({
            data: {
                clubId: club.id,
                title: body.title,
                description: body.description || null,
                type: body.type || 'tournament',
                startsAt: new Date(body.startsAt),
                endsAt: body.endsAt ? new Date(body.endsAt) : null,
                maxParticipants: Number(body.maxParticipants) || 16,
                entryFee: Number(body.entryFee) || 0,
            },
        });

        return NextResponse.json({ event }, { status: 201 });
    } catch (error) {
        console.error('[POST /api/events]', error);
        return NextResponse.json({ error: 'Failed to create event' }, { status: 500 });
    }
}
