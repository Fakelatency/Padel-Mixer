import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * POST /api/events/[id]/convert
 * Converts confirmed event registrations into a ready-to-play Tournament.
 */
export async function POST(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const event = await prisma.clubEvent.findUnique({
            where: { id },
            include: {
                registrations: {
                    where: { status: 'confirmed' },
                    orderBy: { createdAt: 'asc' },
                },
            },
        });

        if (!event) {
            return NextResponse.json({ error: 'Event not found' }, { status: 404 });
        }

        const players = event.registrations.map((reg, idx) => ({
            id: `p_${idx + 1}_${reg.id.slice(0, 6)}`,
            name: reg.playerName,
            linkedUserId: reg.userId || undefined,
        }));

        const tournamentId = `t_${Date.now()}`;
        const nowIso = new Date().toISOString();

        const tournamentPayload = {
            id: tournamentId,
            name: event.title,
            format: event.type === 'americano' ? 'americano' : 'mexicano',
            scoringSystem: 24,
            players,
            teams: [],
            courts: Math.max(1, Math.floor(players.length / 4)),
            rounds: [],
            currentRound: 0,
            roundMode: 'unlimited',
            totalRounds: null,
            rankingStrategy: 'points',
            finalPairing: '1&2v3&4',
            status: 'setup',
            createdAt: nowIso,
            updatedAt: nowIso,
        };

        const created = await prisma.tournament.create({
            data: {
                id: tournamentId,
                clubId: event.clubId,
                name: event.title,
                status: 'setup',
                data: JSON.stringify(tournamentPayload),
                isOfficial: true,
                entryFee: event.entryFee,
            },
        });

        await prisma.clubEvent.update({
            where: { id: event.id },
            data: {
                status: 'converted',
                tournamentId: created.id,
            },
        });

        return NextResponse.json({ ok: true, tournamentId: created.id, playersCount: players.length });
    } catch (error) {
        console.error('[POST /api/events/[id]/convert]', error);
        return NextResponse.json({ error: 'Conversion failed' }, { status: 500 });
    }
}
