import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireClubAdmin } from '@/lib/admin';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;

    const { club } = authResult;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    const [
        eventsCount,
        todayBookings,
        activeTournaments,
        activeLeagues,
        unpaidRegistrations,
        tournaments,
        recentBookings,
        notifications,
    ] = await Promise.all([
        prisma.clubEvent.count({ where: { clubId: club.id, startsAt: { gte: todayStart } } }),
        prisma.courtBooking.findMany({
            where: {
                court: { clubId: club.id },
                startsAt: { gte: todayStart, lte: todayEnd },
                status: { not: 'cancelled' },
            },
        }),
        prisma.tournament.count({ where: { clubId: club.id, status: 'active' } }),
        prisma.league.count({ where: { clubId: club.id, status: 'active' } }),
        prisma.eventRegistration.count({
            where: { event: { clubId: club.id }, paymentStatus: 'unpaid', status: { not: 'cancelled' } },
        }),
        prisma.tournament.findMany({
            where: { OR: [{ clubId: club.id }, { clubId: null }] },
            orderBy: { updatedAt: 'desc' },
            take: 30,
            select: {
                id: true,
                name: true,
                status: true,
                isOfficial: true,
                entryFee: true,
                updatedAt: true,
            },
        }),
        prisma.courtBooking.findMany({
            where: { court: { clubId: club.id } },
            include: { court: true },
            orderBy: { startsAt: 'desc' },
            take: 40,
        }),
        prisma.notificationLog.findMany({
            where: { clubId: club.id },
            orderBy: { createdAt: 'desc' },
            take: 30,
        }),
    ]);

    return NextResponse.json({
        club,
        kpis: {
            upcomingEvents: eventsCount,
            todayBookings: todayBookings.length,
            todayBookingRevenue: todayBookings.reduce((s, b) => s + b.pricePln, 0),
            activeTournaments,
            activeLeagues,
            unpaidRegistrations,
        },
        tournaments,
        bookings: recentBookings,
        notifications,
    });
}
