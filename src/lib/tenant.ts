import { headers } from 'next/headers';
import { prisma } from './prisma';
import { brand } from './brand';

export interface ActiveTenant {
    id: string | null;
    slug: string;
    name: string;
    logoUrl: string;
    signetUrl: string;
    primaryColor: string;
    accentColor: string;
    plan: string;
    klubyOrgSlug: string | null;
    paymentsEnabled: boolean;
    bookingsEnabled: boolean;
    paymentProvider: string | null;
    mode: 'single' | 'multi';
}

const DEFAULT_TENANT: ActiveTenant = {
    id: null,
    slug: process.env.DEFAULT_CLUB_SLUG || 'baza-padel-club',
    name: brand.clubName,
    logoUrl: brand.logoPath,
    signetUrl: brand.signetPath,
    primaryColor: brand.colors.primary[900],
    accentColor: brand.colors.accent[500],
    plan: 'dedicated',
    klubyOrgSlug: process.env.DEFAULT_KLUBY_ORG_SLUG || 'baza-padel-club',
    paymentsEnabled: false,
    bookingsEnabled: false,
    paymentProvider: null,
    mode: process.env.TENANT_MODE === 'multi' ? 'multi' : 'single',
};

/**
 * Resolves the active club tenant for both Multi-Tenant SaaS (subdomain / header / query)
 * and Single-Tenant Dedicated White-Label deployments.
 */
export async function resolveTenant(explicitSlug?: string | null): Promise<ActiveTenant> {
    const mode = process.env.TENANT_MODE === 'multi' ? 'multi' : 'single';
    let slug = explicitSlug || process.env.DEFAULT_CLUB_SLUG || 'baza-padel-club';

    if (mode === 'multi' && !explicitSlug) {
        try {
            const h = await headers();
            const headerSlug = h.get('x-club-slug');
            const host = h.get('host') || '';
            if (headerSlug) {
                slug = headerSlug;
            } else if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
                const parts = host.split('.');
                if (parts.length >= 3 && parts[0] !== 'www') {
                    slug = parts[0];
                }
            }
        } catch {
            // headers() unavailable outside request context
        }
    }

    try {
        const club = await prisma.club.findUnique({ where: { slug } });
        if (club) {
            return {
                id: club.id,
                slug: club.slug,
                name: club.name,
                logoUrl: club.logoUrl || brand.logoPath,
                signetUrl: club.signetUrl || brand.signetPath,
                primaryColor: club.primaryColor,
                accentColor: club.accentColor,
                plan: club.plan,
                klubyOrgSlug: club.klubyOrgSlug,
                paymentsEnabled: club.paymentsEnabled,
                bookingsEnabled: club.bookingsEnabled,
                paymentProvider: club.paymentProvider,
                mode,
            };
        }
    } catch {
        // Fallback to static brand config if DB table not migrated yet
    }

    return { ...DEFAULT_TENANT, slug, mode };
}

/**
 * Ensures a default Club record exists in DB (useful for first-run in Single-Tenant or SaaS seeding).
 */
export async function ensureDefaultClub(slug?: string | null) {
    const targetSlug = slug || process.env.DEFAULT_CLUB_SLUG || 'baza-padel-club';
    return prisma.club.upsert({
        where: { slug: targetSlug },
        update: {},
        create: {
            slug: targetSlug,
            name: brand.clubName,
            logoUrl: brand.logoPath,
            signetUrl: brand.signetPath,
            primaryColor: brand.colors.primary[900],
            accentColor: brand.colors.accent[500],
            plan: 'pro',
            klubyOrgSlug: process.env.DEFAULT_KLUBY_ORG_SLUG || 'baza-padel-club',
        },
    });
}
