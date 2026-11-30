import crypto from 'crypto';
import {
    CheckoutSessionInput,
    CheckoutSessionResult,
    PaymentProviderAdapter,
    WebhookVerificationResult,
} from './types';

function getPayuBaseUrl() {
    return process.env.PAYU_SANDBOX === 'true'
        ? 'https://secure.snd.payu.com'
        : 'https://secure.payu.com';
}

async function getPayuAccessToken(): Promise<string> {
    const clientId = process.env.PAYU_CLIENT_ID;
    const clientSecret = process.env.PAYU_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
        throw new Error('PAYU_CLIENT_ID and PAYU_CLIENT_SECRET are not configured');
    }

    const res = await fetch(`${getPayuBaseUrl()}/pl/standard/user/oauth/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
        }).toString(),
    });

    const data = await res.json();
    if (!res.ok || !data.access_token) {
        throw new Error('PayU OAuth authorization failed');
    }
    return data.access_token;
}

export const payuAdapter: PaymentProviderAdapter = {
    async createCheckout(input: CheckoutSessionInput): Promise<CheckoutSessionResult> {
        const posId = process.env.PAYU_POS_ID;
        if (!posId) {
            throw new Error('PAYU_POS_ID is not configured');
        }

        const token = await getPayuAccessToken();
        const extOrderId = `${input.metadata.targetType}_${input.metadata.targetId}_${Date.now()}`;

        const res = await fetch(`${getPayuBaseUrl()}/api/v2_1/orders`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            redirect: 'manual',
            body: JSON.stringify({
                notifyUrl: input.notifyUrl,
                continueUrl: input.successUrl,
                customerIp: input.customerIp || '127.0.0.1',
                merchantPosId: posId,
                description: input.title,
                currencyCode: 'PLN',
                totalAmount: String(Math.round(input.amountPln * 100)),
                extOrderId,
                buyer: {
                    email: input.customerEmail,
                    language: 'pl',
                },
                products: [
                    {
                        name: input.title,
                        unitPrice: String(Math.round(input.amountPln * 100)),
                        quantity: '1',
                    },
                ],
            }),
        });

        const data = await res.json();
        if (!data.redirectUri || !data.orderId) {
            throw new Error(data.status?.statusDesc || 'PayU order creation failed');
        }

        return {
            provider: 'payu',
            redirectUrl: data.redirectUri,
            externalPaymentId: data.orderId,
        };
    },

    async verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookVerificationResult> {
        const secondKey = process.env.PAYU_SECOND_KEY;
        const sigHeader = headers.get('openpayu-signature') || '';

        if (secondKey && sigHeader) {
            const parts = Object.fromEntries(
                sigHeader.split(';').map((p) => {
                    const [k, v] = p.split('=');
                    return [k?.trim(), v?.trim()];
                })
            );
            const expected = crypto
                .createHash('md5')
                .update(`${rawBody}${secondKey}`, 'utf8')
                .digest('hex');

            if (parts.signature !== expected) {
                throw new Error('Invalid PayU OpenPayu-Signature');
            }
        }

        const payload = JSON.parse(rawBody);
        const order = payload.order || {};
        return {
            paid: order.status === 'COMPLETED',
            externalPaymentId: order.orderId || '',
            metadata: { extOrderId: order.extOrderId || '' },
        };
    },
};
