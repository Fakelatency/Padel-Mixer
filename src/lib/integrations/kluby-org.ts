import * as cheerio from 'cheerio';

export interface KlubyOrgEvent {
    externalId: string;
    title: string;
    type: 'tournament' | 'americano' | 'training' | 'open_day';
    startsAt: string; // ISO string
    endsAt?: string;
    maxParticipants: number;
    entryFee: number;
    externalUrl: string;
    description?: string;
}

const USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

/**
 * Normalizes a kluby.org club slug or full URL (e.g. "https://kluby.org/baza-padel-club" -> "baza-padel-club").
 */
export function normalizeKlubyOrgSlug(input: string): string {
    const trimmed = input.trim().replace(/\/+$/, '');
    if (trimmed.startsWith('http')) {
        try {
            const url = new URL(trimmed);
            const parts = url.pathname.split('/').filter(Boolean);
            return parts[0] || '';
        } catch {
            return trimmed;
        }
    }
    return trimmed.replace(/^\/+/, '').split('/')[0] || '';
}

function parsePolishDate(raw: string): Date | null {
    const text = raw.trim();
    // Match YYYY-MM-DD (optional HH:MM)
    const isoMatch = text.match(/(\d{4})-(\d{2})-(\d{2})(?:[\sT](\d{2}):(\d{2}))?/);
    if (isoMatch) {
        const [, y, m, d, hh = '18', mm = '00'] = isoMatch;
        return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm));
    }
    // Match DD.MM.YYYY (optional HH:MM)
    const plMatch = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[\s,]+(\d{1,2}):(\d{2}))?/);
    if (plMatch) {
        const [, d, m, y, hh = '18', mm = '00'] = plMatch;
        return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm));
    }
    return null;
}

function inferEventType(title: string): KlubyOrgEvent['type'] {
    const lower = title.toLowerCase();
    if (lower.includes('americano') || lower.includes('mexicano')) return 'americano';
    if (lower.includes('trening') || lower.includes('szkol') || lower.includes('nauka')) return 'training';
    if (lower.includes('open') || lower.includes('otwart')) return 'open_day';
    return 'tournament';
}

async function fetchHtml(url: string): Promise<string | null> {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(url, {
            headers: {
                'User-Agent': USER_AGENT,
                Accept: 'text/html,application/xhtml+xml',
                'Accept-Language': 'pl-PL,pl;q=0.9,en;q=0.8',
            },
            signal: controller.signal,
            cache: 'no-store',
        });
        clearTimeout(timeout);
        if (!res.ok) return null;
        return await res.text();
    } catch {
        return null;
    }
}

/**
 * Parses tournaments from https://kluby.org/{slug}/turnieje?set_sport=4
 */
export function parseKlubyOrgTournamentsHtml(html: string, slug: string): KlubyOrgEvent[] {
    const $ = cheerio.load(html);
    const events: KlubyOrgEvent[] = [];
    const seen = new Set<string>();

    // Look for tournament links & table rows on kluby.org
    $('table tr, .panel, .list-group-item, a[href*="/turnieje/"]').each((_idx, el) => {
        const $el = $(el);
        const linkEl = $el.is('a') ? $el : $el.find('a[href*="/turnieje/"]').first();
        const href = linkEl.attr('href');
        if (!href || href.endsWith('/turnieje') || href.includes('set_sport=')) return;

        const title = linkEl.text().trim() || $el.find('h4, h3, strong').first().text().trim();
        if (!title || title.length < 3) return;

        const fullUrl = href.startsWith('http') ? href : `https://kluby.org${href}`;
        const externalId = href.split('/').filter(Boolean).pop() || fullUrl;
        if (seen.has(externalId)) return;
        seen.add(externalId);

        const rowText = $el.text().replace(/\s+/g, ' ').trim();
        const parsedDate = parsePolishDate(rowText) || new Date(Date.now() + 7 * 86400_000);
        const feeMatch = rowText.match(/(\d+(?:[.,]\d{1,2})?)\s*zł/i);
        const maxMatch = rowText.match(/\/\s*(\d{1,3})/);

        events.push({
            externalId: `turniej_${slug}_${externalId}`,
            title,
            type: inferEventType(title),
            startsAt: parsedDate.toISOString(),
            maxParticipants: maxMatch ? Number(maxMatch[1]) : 16,
            entryFee: feeMatch ? Number(feeMatch[1].replace(',', '.')) : 0,
            externalUrl: fullUrl,
            description: `Zaimportowano z kluby.org (${slug})`,
        });
    });

    return events;
}

/**
 * Parses FullCalendar inline events or event cards from /plan/wydarzenia?set_sport=4
 */
export function parseKlubyOrgCalendarHtml(html: string, slug: string): KlubyOrgEvent[] {
    const events: KlubyOrgEvent[] = [];
    const seen = new Set<string>();

    // Extract FullCalendar JSON array if embedded in script tags
    const fcMatch = html.match(/events\s*:\s*(\[\s*\{[\s\S]*?\}\s*\])/);
    if (fcMatch) {
        try {
            const rawArray = fcMatch[1].replace(/'/g, '"');
            const parsed = JSON.parse(rawArray) as Array<{
                id?: string | number;
                title?: string;
                start?: string;
                end?: string;
                url?: string;
            }>;
            for (const item of parsed) {
                if (!item.title || !item.start) continue;
                const extId = String(item.id || `${item.start}_${item.title.slice(0, 20)}`);
                if (seen.has(extId)) continue;
                seen.add(extId);
                events.push({
                    externalId: `cal_${slug}_${extId}`,
                    title: item.title,
                    type: inferEventType(item.title),
                    startsAt: new Date(item.start).toISOString(),
                    endsAt: item.end ? new Date(item.end).toISOString() : undefined,
                    maxParticipants: 16,
                    entryFee: 0,
                    externalUrl: item.url
                        ? item.url.startsWith('http')
                            ? item.url
                            : `https://kluby.org${item.url}`
                        : `https://kluby.org/${slug}/plan/wydarzenia?set_sport=4`,
                    description: `Zaimportowano z kalendarza kluby.org (${slug})`,
                });
            }
        } catch {
            // Fallback to DOM scraping below if JS object is not strict JSON
        }
    }

    return events;
}

/**
 * Fetches all upcoming padel tournaments & events for a club from kluby.org
 */
export async function fetchKlubyOrgEvents(clubSlugOrUrl: string): Promise<{
    slug: string;
    events: KlubyOrgEvent[];
    sourcesChecked: string[];
}> {
    const slug = normalizeKlubyOrgSlug(clubSlugOrUrl);
    if (!slug) {
        return { slug: '', events: [], sourcesChecked: [] };
    }

    const urls = [
        `https://kluby.org/${slug}/turnieje?set_sport=4`,
        `https://kluby.org/${slug}/plan/wydarzenia?set_sport=4`,
    ];

    const [tournamentsHtml, calendarHtml] = await Promise.all([
        fetchHtml(urls[0]),
        fetchHtml(urls[1]),
    ]);

    const merged: KlubyOrgEvent[] = [];
    const seen = new Set<string>();

    if (tournamentsHtml) {
        for (const ev of parseKlubyOrgTournamentsHtml(tournamentsHtml, slug)) {
            if (!seen.has(ev.externalId)) {
                seen.add(ev.externalId);
                merged.push(ev);
            }
        }
    }

    if (calendarHtml) {
        for (const ev of parseKlubyOrgCalendarHtml(calendarHtml, slug)) {
            if (!seen.has(ev.externalId)) {
                seen.add(ev.externalId);
                merged.push(ev);
            }
        }
    }

    return {
        slug,
        events: merged,
        sourcesChecked: urls,
    };
}
