import { NextRequest, NextResponse } from 'next/server';
import { fetchKlubyOrgEvents } from '@/lib/integrations/kluby-org';

/**
 * GET /api/integrations/kluby-org/preview?slug=baza-padel-club
 * Previews events/tournaments fetched live from kluby.org without writing to DB.
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get('slug') || process.env.DEFAULT_KLUBY_ORG_SLUG || 'baza-padel-club';

    const result = await fetchKlubyOrgEvents(slug);
    return NextResponse.json({
        ok: true,
        slug: result.slug,
        count: result.events.length,
        sourcesChecked: result.sourcesChecked,
        events: result.events,
    });
}
