import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultClub } from '@/lib/tenant';
import { fetchKlubyOrgEvents } from '@/lib/integrations/kluby-org';

/**
 * POST /api/integrations/kluby-org/sync
 * Body: { klubyOrgSlug?: string, clubSlug?: string }
 * Imports and deduplicates events from kluby.org into ClubEvent.
 */
export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => ({}));
        const club = await ensureDefaultClub(body.clubSlug);
        const klubySlug = body.klubyOrgSlug || club.klubyOrgSlug || 'baza-padel-club';

        const { slug, events, sourcesChecked } = await fetchKlubyOrgEvents(klubySlug);

        let created = 0;
        let updated = 0;

        for (const ev of events) {
            const existing = await prisma.clubEvent.findUnique({
                where: {
                    clubId_externalSource_externalId: {
                        clubId: club.id,
                        externalSource: 'kluby_org',
                        externalId: ev.externalId,
                    },
                },
            });

            if (existing) {
                await prisma.clubEvent.update({
                    where: { id: existing.id },
                    data: {
                        title: ev.title,
                        startsAt: new Date(ev.startsAt),
                        endsAt: ev.endsAt ? new Date(ev.endsAt) : null,
                        entryFee: ev.entryFee,
                        externalUrl: ev.externalUrl,
                    },
                });
                updated++;
            } else {
                await prisma.clubEvent.create({
                    data: {
                        clubId: club.id,
                        title: ev.title,
                        description: ev.description,
                        type: ev.type,
                        startsAt: new Date(ev.startsAt),
                        endsAt: ev.endsAt ? new Date(ev.endsAt) : null,
                        maxParticipants: ev.maxParticipants,
                        entryFee: ev.entryFee,
                        externalSource: 'kluby_org',
                        externalId: ev.externalId,
                        externalUrl: ev.externalUrl,
                    },
                });
                created++;
            }
        }

        return NextResponse.json({
            ok: true,
            clubId: club.id,
            klubyOrgSlug: slug,
            sourcesChecked,
            fetched: events.length,
            created,
            updated,
        });
    } catch (error) {
        console.error('[POST /api/integrations/kluby-org/sync]', error);
        return NextResponse.json({ error: 'Sync failed', details: String(error) }, { status: 500 });
    }
}
