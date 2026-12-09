import "server-only";

import { googleWalletReady } from "./google-wallet";

/**
 * Which wallet buttons are live on the customer card page.
 *  - Google: built (lib/google-wallet.ts). Live once GOOGLE_WALLET_ISSUER_ID and GOOGLE_WALLET_SERVICE_ACCOUNT are set.
 *  - Apple: not built yet. Needs an Apple Developer account and a Pass Type ID certificate, then a signed .pkpass
 *    per card at /api/wallet/apple/[token] and Apple's pass web service so stamps update the pass.
 */
export const wallet = {
  apple: false,
  get google() {
    return googleWalletReady();
  },
};
