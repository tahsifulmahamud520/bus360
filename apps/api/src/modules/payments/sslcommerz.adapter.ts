import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type {
  InitiatePaymentRequest,
  InitiatePaymentResult,
  PaymentGatewayProvider,
  VerifiedPaymentResult,
} from "./payment-provider.interface";

/**
 * SSLCommerz payment adapter skeleton (Phase 3 wires live sandbox HTTP calls).
 * Fails loudly when credentials are absent so misconfigured deploys never fake success.
 */
@Injectable()
export class SslCommerzAdapter implements PaymentGatewayProvider {
  readonly provider = "SSLCOMMERZ" as const;

  private assertConfigured(): { storeId: string; storePassword: string; baseUrl: string } {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (!storeId || !storePassword) {
      throw new ServiceUnavailableException(
        "SSLCommerz merchant credentials are not configured (set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD).",
      );
    }
    const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== "false";
    const baseUrl = isSandbox
      ? "https://sandbox.sslcommerz.com"
      : "https://securepay.sslcommerz.com";
    return { storeId, storePassword, baseUrl };
  }

  async initiate(_req: InitiatePaymentRequest): Promise<InitiatePaymentResult> {
    this.assertConfigured();
    throw new ServiceUnavailableException(
      "SSLCommerz initiate endpoint integration is scheduled for Phase 3 after sandbox KYC provisioning.",
    );
  }

  async validateServerSide(_params: {
    tranId: string;
    valId?: string;
    expectedAmountPoisha: number;
  }): Promise<VerifiedPaymentResult> {
    this.assertConfigured();
    throw new ServiceUnavailableException(
      "SSLCommerz server-to-server Validation API integration is scheduled for Phase 3.",
    );
  }
}
