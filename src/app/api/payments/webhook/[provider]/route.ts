import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { stripeAdapter } from '@/lib/payments/stripe';
import { payuAdapter } from '@/lib/payments/payu';
import { sendClubWhatsappNotification } from '@/lib/integrations/whatsapp';

export async function POST(
    req: NextRequest,
    context: { params: Promise<{ provider: string }> }
) {
    try {
        const { provider } = await context.params;
        const rawBody = await req.text();
        const adapter = provider === 'payu' ? payuAdapter : stripeAdapter;

        const verification = await adapter.verifyWebhook(rawBody, req.headers);
        if (verification.paid && verification.externalPaymentId) {
            await prisma.eventRegistration.updateMany({
                where: { externalPaymentId: verification.externalPaymentId },
                data: { paymentStatus: 'paid_online' },
            });
            await prisma.courtBooking.updateMany({
                where: { externalPaymentId: verification.externalPaymentId },
                data: { paymentStatus: 'paid_online' },
            });

            const reg = await prisma.eventRegistration.findFirst({
                where: { externalPaymentId: verification.externalPaymentId },
                include: { event: true },
            });
            if (reg) {
                await sendClubWhatsappNotification(
                    reg.event.clubId,
                    'payment',
                    `💳 Opłacono online (${provider.toUpperCase()}): ${reg.playerName} — „${reg.event.title}” (${reg.event.entryFee} zł).`
                ).catch(() => {});
            }

            const booking = await prisma.courtBooking.findFirst({
                where: { externalPaymentId: verification.externalPaymentId },
                include: { court: true },
            });
            if (booking) {
                await sendClubWhatsappNotification(
                    booking.court.clubId,
                    'payment',
                    `💳 Opłacono rezerwację kortu (${provider.toUpperCase()}): ${booking.playerName} — ${booking.court.name} (${booking.pricePln} zł).`
                ).catch(() => {});
            }
        }

        return NextResponse.json({ received: true });
    } catch (error) {
        console.error('[POST /api/payments/webhook]', error);
        return NextResponse.json({ error: String(error) }, { status: 400 });
    }
}
