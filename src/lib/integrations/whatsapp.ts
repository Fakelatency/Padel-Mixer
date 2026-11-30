import { prisma } from '@/lib/prisma';

export type PadlebotEventType =
    | 'booking'
    | 'event_reg'
    | 'payment'
    | 'daily_summary'
    | 'command_reply'
    | 'test';

function normalizePhone(phone: string): string {
    return phone.replace(/[^\d+]/g, '');
}

/**
 * Sends a WhatsApp message to the club owner via Meta Cloud API, Twilio, or Custom Webhook.
 * If provider credentials are not configured (e.g. demo mode), logs status='simulated'.
 */
export async function sendClubWhatsappNotification(
    clubId: string,
    eventType: PadlebotEventType,
    message: string,
    options: { force?: boolean; recipientOverride?: string } = {}
) {
    const club = await prisma.club.findUnique({ where: { id: clubId } });
    if (!club) return { ok: false, reason: 'Club not found' };

    if (!options.force) {
        if (!club.whatsappEnabled) return { ok: false, reason: 'WhatsApp disabled' };
        if (eventType === 'booking' && !club.notifyOnBooking) return { ok: false, reason: 'Muted' };
        if (eventType === 'event_reg' && !club.notifyOnEventReg) return { ok: false, reason: 'Muted' };
        if (eventType === 'payment' && !club.notifyOnPayment) return { ok: false, reason: 'Muted' };
        if (eventType === 'daily_summary' && !club.notifyDailySummary) return { ok: false, reason: 'Muted' };
    }

    const recipient = options.recipientOverride || club.whatsappOwnerPhone || 'Niepodany numer';
    const provider = club.whatsappProvider || 'meta_cloud';

    let status: 'sent' | 'simulated' | 'failed' = 'simulated';
    let errorMsg: string | null = null;

    try {
        if (provider === 'webhook' && club.whatsappWebhookUrl) {
            const res = await fetch(club.whatsappWebhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    clubId: club.id,
                    clubName: club.name,
                    eventType,
                    recipient,
                    message,
                    timestamp: new Date().toISOString(),
                }),
            });
            status = res.ok ? 'sent' : 'failed';
            if (!res.ok) errorMsg = `Webhook HTTP ${res.status}`;
        } else if (provider === 'meta_cloud') {
            const phoneNumberId = club.whatsappPhoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;
            const accessToken = club.whatsappAccessToken || process.env.WHATSAPP_ACCESS_TOKEN;

            if (phoneNumberId && accessToken && club.whatsappOwnerPhone) {
                const to = normalizePhone(recipient).replace(/^\+/, '');
                const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        messaging_product: 'whatsapp',
                        to,
                        type: 'text',
                        text: { body: message },
                    }),
                });
                status = res.ok ? 'sent' : 'failed';
                if (!res.ok) errorMsg = await res.text();
            } else {
                status = 'simulated';
            }
        } else if (provider === 'twilio') {
            const sid = process.env.TWILIO_ACCOUNT_SID;
            const token = process.env.TWILIO_AUTH_TOKEN;
            const from = process.env.TWILIO_WHATSAPP_FROM;
            if (sid && token && from && club.whatsappOwnerPhone) {
                const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
                const body = new URLSearchParams({
                    From: `whatsapp:${from}`,
                    To: `whatsapp:${normalizePhone(recipient)}`,
                    Body: message,
                });
                const res = await fetch(
                    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
                    {
                        method: 'POST',
                        headers: {
                            Authorization: `Basic ${authHeader}`,
                            'Content-Type': 'application/x-www-form-urlencoded',
                        },
                        body: body.toString(),
                    }
                );
                status = res.ok ? 'sent' : 'failed';
                if (!res.ok) errorMsg = await res.text();
            } else {
                status = 'simulated';
            }
        }
    } catch (err) {
        status = 'failed';
        errorMsg = String(err);
    }

    const log = await prisma.notificationLog.create({
        data: {
            clubId: club.id,
            channel: 'whatsapp',
            eventType,
            recipient,
            message,
            status,
            error: errorMsg,
        },
    });

    return { ok: status !== 'failed', status, log };
}

/**
 * Generates an instant status report for the club owner.
 */
export async function buildClubDailySummary(clubId: string): Promise<string> {
    const club = await prisma.club.findUnique({ where: { id: clubId } });
    if (!club) return 'Nie znaleziono klubu.';

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    const [todayBookings, upcomingEvents, activeTournaments, activeLeagues] = await Promise.all([
        prisma.courtBooking.findMany({
            where: {
                court: { clubId },
                startsAt: { gte: todayStart, lte: todayEnd },
                status: { not: 'cancelled' },
            },
            include: { court: true },
            orderBy: { startsAt: 'asc' },
        }),
        prisma.clubEvent.findMany({
            where: { clubId, startsAt: { gte: todayStart } },
            include: { registrations: { where: { status: 'confirmed' } } },
            orderBy: { startsAt: 'asc' },
            take: 3,
        }),
        prisma.tournament.count({ where: { clubId, status: 'active' } }),
        prisma.league.count({ where: { clubId, status: 'active' } }),
    ]);

    const bookingRevenue = todayBookings.reduce((sum, b) => sum + b.pricePln, 0);

    const lines = [
        `📊 *Padlebot — Raport: ${club.name}*`,
        `📅 Dziś (${todayStart.toLocaleDateString('pl-PL')}):`,
        `• Rezerwacje kortów: ${todayBookings.length} (wartość: ${bookingRevenue} zł)`,
        `• Aktywne turnieje: ${activeTournaments} | Ligi: ${activeLeagues}`,
    ];

    if (upcomingEvents.length > 0) {
        lines.push('', '🎾 *Najbliższe wydarzenia:*');
        for (const ev of upcomingEvents) {
            lines.push(
                `• ${ev.title} (${new Date(ev.startsAt).toLocaleDateString('pl-PL')}) — ${ev.registrations.length}/${ev.maxParticipants} os.`
            );
        }
    }

    return lines.join('\n');
}

/**
 * Handles inbound WhatsApp text commands from the club owner.
 */
export async function handlePadlebotCommand(clubId: string, rawText: string): Promise<string> {
    const cmd = rawText.trim().toLowerCase();

    if (cmd.includes('raport') || cmd.includes('dzisiaj') || cmd.includes('status')) {
        return buildClubDailySummary(clubId);
    }

    if (cmd.includes('korty')) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date(todayStart);
        todayEnd.setHours(23, 59, 59, 999);

        const bookings = await prisma.courtBooking.findMany({
            where: {
                court: { clubId },
                startsAt: { gte: todayStart, lte: todayEnd },
                status: { not: 'cancelled' },
            },
            include: { court: true },
            orderBy: { startsAt: 'asc' },
        });

        if (bookings.length === 0) return '🎾 Dziś brak rezerwacji kortów.';
        return [
            '🎾 *Dzisiejsze rezerwacje kortów:*',
            ...bookings.map(
                (b) =>
                    `• ${new Date(b.startsAt).toLocaleTimeString('pl-PL', {
                        hour: '2-digit',
                        minute: '2-digit',
                    })} ${b.court.name} — ${b.playerName} (${b.paymentStatus === 'paid_online' ? 'opłacone' : 'w klubie'})`
            ),
        ].join('\n');
    }

    if (cmd.includes('zapisy') || cmd.includes('wydarzenia')) {
        const events = await prisma.clubEvent.findMany({
            where: { clubId, startsAt: { gte: new Date() } },
            include: { registrations: { where: { status: { not: 'cancelled' } } } },
            orderBy: { startsAt: 'asc' },
            take: 5,
        });
        if (events.length === 0) return '📅 Brak nadchodzących wydarzeń.';
        return [
            '📅 *Zapisy na wydarzenia:*',
            ...events.map((ev) => {
                const confirmed = ev.registrations.filter((r) => r.status === 'confirmed').length;
                const waitlist = ev.registrations.filter((r) => r.status === 'waitlist').length;
                return `• ${ev.title}: ${confirmed}/${ev.maxParticipants}${waitlist > 0 ? ` (+${waitlist} rez.)` : ''}`;
            }),
        ].join('\n');
    }

    return [
        '🤖 *Padlebot — dostępne komendy:*',
        '• `raport` — podsumowanie dnia (rezerwacje, przychód, turnieje)',
        '• `korty` — lista dzisiejszych rezerwacji',
        '• `zapisy` — stan zapisów na nadchodzące wydarzenia',
    ].join('\n');
}
