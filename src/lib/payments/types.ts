export type PaymentProviderName = 'stripe' | 'payu';

export interface CheckoutSessionInput {
    amountPln: number;
    title: string;
    description?: string;
    customerEmail: string;
    customerIp?: string;
    successUrl: string;
    cancelUrl: string;
    notifyUrl: string;
    metadata: {
        clubId: string;
        targetType: 'event_registration' | 'court_booking';
        targetId: string;
    };
}

export interface CheckoutSessionResult {
    provider: PaymentProviderName;
    redirectUrl: string;
    externalPaymentId: string;
}

export interface WebhookVerificationResult {
    paid: boolean;
    externalPaymentId: string;
    metadata?: Record<string, string>;
}

export interface PaymentProviderAdapter {
    createCheckout(input: CheckoutSessionInput): Promise<CheckoutSessionResult>;
    verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookVerificationResult>;
}
