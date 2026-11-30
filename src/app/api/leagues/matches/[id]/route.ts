import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function parseScoreText(scoreText: string): {
    homeSets: number;
    awaySets: number;
    homeGames: number;
    awayGames: number;
} {
    const sets = scoreText.split(',').map((s) => s.trim()).filter(Boolean);
    let homeSets = 0;
    let awaySets = 0;
    let homeGames = 0;
    let awayGames = 0;

    for (const s of sets) {
        const parts = s.split(/[:\-]/).map((n) => Number(n.trim()));
        if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
            homeGames += parts[0];
            awayGames += parts[1];
            if (parts[0] > parts[1]) homeSets++;
            else if (parts[1] > parts[0]) awaySets++;
        }
    }

    return { homeSets, awaySets, homeGames, awayGames };
}

/**
 * PATCH /api/leagues/matches/[id]
 * Body: { scoreText: "6:4, 6:3" }
 * Updates match result and recalculates division team standings.
 */
export async function PATCH(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const body = await req.json();
        const scoreText = String(body.scoreText || '').trim();
        if (!scoreText) {
            return NextResponse.json({ error: 'scoreText is required' }, { status: 400 });
        }

        const existing = await prisma.leagueMatch.findUnique({
            where: { id },
            include: { division: { include: { league: true } } },
        });
        if (!existing) {
            return NextResponse.json({ error: 'Match not found' }, { status: 404 });
        }

        const { homeSets, awaySets, homeGames, awayGames } = parseScoreText(scoreText);
        const winnerId =
            homeSets > awaySets
                ? existing.homeTeamId
                : awaySets > homeSets
                  ? existing.awayTeamId
                  : null;

        await prisma.leagueMatch.update({
            where: { id },
            data: {
                scoreText,
                homeSets,
                awaySets,
                homeGames,
                awayGames,
                winnerId,
                status: 'completed',
            },
        });

        // Recalculate all teams in this division from completed matches
        const teams = await prisma.leagueTeam.findMany({
            where: { divisionId: existing.divisionId },
        });
        const completedMatches = await prisma.leagueMatch.findMany({
            where: { divisionId: existing.divisionId, status: 'completed' },
        });

        const { winPoints, drawPoints, lossPoints } = existing.division.league;

        for (const team of teams) {
            let points = 0;
            let played = 0;
            let won = 0;
            let lost = 0;
            let setsWon = 0;
            let setsLost = 0;
            let gamesWon = 0;
            let gamesLost = 0;

            for (const m of completedMatches) {
                const isHome = m.homeTeamId === team.id;
                const isAway = m.awayTeamId === team.id;
                if (!isHome && !isAway) continue;

                played++;
                const mySets = isHome ? (m.homeSets ?? 0) : (m.awaySets ?? 0);
                const oppSets = isHome ? (m.awaySets ?? 0) : (m.homeSets ?? 0);
                const myGames = isHome ? (m.homeGames ?? 0) : (m.awayGames ?? 0);
                const oppGames = isHome ? (m.awayGames ?? 0) : (m.homeGames ?? 0);

                setsWon += mySets;
                setsLost += oppSets;
                gamesWon += myGames;
                gamesLost += oppGames;

                if (m.winnerId === team.id) {
                    won++;
                    points += winPoints;
                } else if (m.winnerId === null) {
                    points += drawPoints;
                } else {
                    lost++;
                    points += lossPoints;
                }
            }

            await prisma.leagueTeam.update({
                where: { id: team.id },
                data: { points, played, won, lost, setsWon, setsLost, gamesWon, gamesLost },
            });
        }

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error('[PATCH /api/leagues/matches/[id]]', error);
        return NextResponse.json({ error: 'Failed to update match' }, { status: 500 });
    }
}
