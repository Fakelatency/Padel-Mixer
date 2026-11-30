import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultClub, resolveTenant } from '@/lib/tenant';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = await resolveTenant(searchParams.get('clubSlug'));
        if (!tenant.id) return NextResponse.json({ leagues: [] });

        const leagues = await prisma.league.findMany({
            where: { clubId: tenant.id },
            orderBy: { createdAt: 'desc' },
            include: {
                divisions: {
                    orderBy: { order: 'asc' },
                    include: {
                        teams: {
                            orderBy: [{ points: 'desc' }, { setsWon: 'desc' }, { gamesWon: 'desc' }],
                        },
                        matches: {
                            orderBy: [{ round: 'asc' }, { id: 'asc' }],
                            include: { homeTeam: true, awayTeam: true },
                        },
                    },
                },
            },
        });

        return NextResponse.json({ leagues });
    } catch (error) {
        console.error('[GET /api/leagues]', error);
        return NextResponse.json({ error: 'Failed to load leagues' }, { status: 500 });
    }
}

/**
 * POST /api/leagues
 * Creates a league with an initial division, teams, and round-robin match schedule.
 */
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const club = await ensureDefaultClub(body.clubSlug);
        const teamNames: string[] = Array.isArray(body.teams)
            ? body.teams.filter((t: string) => t.trim().length > 0)
            : [];

        if (!body.name || teamNames.length < 2) {
            return NextResponse.json(
                { error: 'League name and at least 2 teams are required' },
                { status: 400 }
            );
        }

        const league = await prisma.league.create({
            data: {
                clubId: club.id,
                name: body.name,
                season: body.season || 'Sezon 2026',
                divisions: {
                    create: {
                        name: body.divisionName || 'Dywizja A',
                        order: 1,
                        teams: {
                            create: teamNames.map((name) => ({
                                name,
                                player1Name: name,
                            })),
                        },
                    },
                },
            },
            include: {
                divisions: { include: { teams: true } },
            },
        });

        // Generate round-robin schedule for the division
        const division = league.divisions[0];
        const teams = division.teams;
        const matchData: Array<{
            divisionId: string;
            round: number;
            homeTeamId: string;
            awayTeamId: string;
        }> = [];

        let round = 1;
        for (let i = 0; i < teams.length; i++) {
            for (let j = i + 1; j < teams.length; j++) {
                matchData.push({
                    divisionId: division.id,
                    round: ((round - 1) % Math.max(1, teams.length - 1)) + 1,
                    homeTeamId: teams[i].id,
                    awayTeamId: teams[j].id,
                });
                round++;
            }
        }

        if (matchData.length > 0) {
            await prisma.leagueMatch.createMany({ data: matchData });
        }

        return NextResponse.json({ league }, { status: 201 });
    } catch (error) {
        console.error('[POST /api/leagues]', error);
        return NextResponse.json({ error: 'Failed to create league' }, { status: 500 });
    }
}
