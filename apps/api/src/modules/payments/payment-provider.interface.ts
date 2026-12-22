import type { PaymentProvider } from "@bus360/contracts";

export interface InitiatePaymentRequest {
  tranId: string;
  bookingId: string;
  amountPoisha: number;
  currency: "BDT";
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
}

export interface InitiatePaymentResult {
  gatewayUrl: string;
  sessionKey?: string;
}

export interface VerifiedPaymentResult {
  valid: boolean;
  providerValId?: string;
  tranId: string;
  amountPoisha: number;
  currency: string;
  rawStatus: string;
}

/**
 * Provider adapter contract so SSLCommerz, direct bKash, Nagad, and Counter Cash
 * share one strict zero-trust booking verification lifecycle.
 */
export interface PaymentGatewayProvider {
  readonly provider: PaymentProvider;
  initiate(req: InitiatePaymentRequest): Promise<InitiatePaymentResult>;
  validateServerSide(params: {
    tranId: string;
    valId?: string;
    expectedAmountPoisha: number;
  }): Promise<VerifiedPaymentResult>;
}
