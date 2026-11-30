import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { stripeAdapter } from '@/lib/payments/stripe';
import { payuAdapter } from '@/lib/payments/payu';
import { PaymentProviderName } from '@/lib/payments/types';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const provider: PaymentProviderName = body.provider === 'payu' ? 'payu' : 'stripe';
        const adapter = provider === 'payu' ? payuAdapter : stripeAdapter;

        const origin = req.headers.get('origin') || process.env.BETTER_AUTH_URL || 'http://localhost:3132';
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '/turnieje';

        const result = await adapter.createCheckout({
            amountPln: Number(body.amountPln) || 0,
            title: body.title || 'Opłata Padel Mixer',
            customerEmail: body.customerEmail || 'gracz@padelmixer.pl',
            customerIp: req.headers.get('x-forwarded-for') || '127.0.0.1',
            successUrl: body.successUrl || `${origin}${basePath}/events?paid=1`,
            cancelUrl: body.cancelUrl || `${origin}${basePath}/events?cancelled=1`,
            notifyUrl: `${origin}${basePath}/api/payments/webhook/${provider}`,
            metadata: {
                clubId: body.clubId || '',
                targetType: body.targetType || 'event_registration',
                targetId: body.targetId || '',
            },
        });

        if (body.targetType === 'event_registration' && body.targetId) {
            await prisma.eventRegistration.update({
                where: { id: body.targetId },
                data: {
                    paymentProvider: provider,
                    externalPaymentId: result.externalPaymentId,
                },
            });
        } else if (body.targetType === 'court_booking' && body.targetId) {
            await prisma.courtBooking.update({
                where: { id: body.targetId },
                data: {
                    paymentProvider: provider,
                    externalPaymentId: result.externalPaymentId,
                },
            });
        }

        return NextResponse.json(result);
    } catch (error) {
        console.error('[POST /api/payments/checkout]', error);
        return NextResponse.json({ error: String(error) }, { status: 400 });
    }
}
