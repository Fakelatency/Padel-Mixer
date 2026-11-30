import crypto from 'crypto';
import {
    CheckoutSessionInput,
    CheckoutSessionResult,
    PaymentProviderAdapter,
    WebhookVerificationResult,
} from './types';

export const stripeAdapter: PaymentProviderAdapter = {
    async createCheckout(input: CheckoutSessionInput): Promise<CheckoutSessionResult> {
        const secretKey = process.env.STRIPE_SECRET_KEY;
        if (!secretKey) {
            throw new Error('STRIPE_SECRET_KEY is not configured');
        }

        const params = new URLSearchParams();
        params.append('mode', 'payment');
        params.append('success_url', input.successUrl);
        params.append('cancel_url', input.cancelUrl);
        params.append('customer_email', input.customerEmail);
        params.append('payment_method_types[0]', 'card');
        params.append('payment_method_types[1]', 'blik');
        params.append('payment_method_types[2]', 'p24');
        params.append('line_items[0][price_data][currency]', 'pln');
        params.append('line_items[0][price_data][unit_amount]', String(Math.round(input.amountPln * 100)));
        params.append('line_items[0][price_data][product_data][name]', input.title);
        params.append('line_items[0][quantity]', '1');
        params.append('metadata[clubId]', input.metadata.clubId);
        params.append('metadata[targetType]', input.metadata.targetType);
        params.append('metadata[targetId]', input.metadata.targetId);

        const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${secretKey}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error?.message || 'Stripe checkout creation failed');
        }

        return {
            provider: 'stripe',
            redirectUrl: data.url,
            externalPaymentId: data.id,
        };
    },

    async verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookVerificationResult> {
        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
        const sigHeader = headers.get('stripe-signature') || '';

        if (webhookSecret) {
            const parts = Object.fromEntries(
                sigHeader.split(',').map((p) => {
                    const [k, v] = p.split('=');
                    return [k, v];
                })
            );
            const signedPayload = `${parts.t}.${rawBody}`;
            const expected = crypto
                .createHmac('sha256', webhookSecret)
                .update(signedPayload, 'utf8')
                .digest('hex');

            if (parts.v1 !== expected) {
                throw new Error('Invalid Stripe webhook signature');
            }
        }

        const event = JSON.parse(rawBody);
        const session = event.data?.object || {};
        return {
            paid: event.type === 'checkout.session.completed' && session.payment_status === 'paid',
            externalPaymentId: session.id || '',
            metadata: session.metadata || {},
        };
    },
};
