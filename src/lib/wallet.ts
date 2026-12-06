import "server-only";

/**
 * Wallet integration status. Apple needs a Pass Type ID certificate (Apple Developer account);
 * Google needs an approved Google Wallet issuer account. Until those exist, the card works as a
 * web page the customer can save to the home screen, and the wallet buttons show "coming soon".
 *
 * Next step once accounts are ready:
 *  - Apple: generate a signed .pkpass per card (e.g. with the passkit-generator package) at
 *    /api/wallet/apple/[token], and implement Apple's pass web service so stamps update the pass.
 *  - Google: create a LoyaltyClass per merchant and a LoyaltyObject per card, return a
 *    "Save to Google Wallet" JWT link at /api/wallet/google/[token], and PATCH the object on each stamp.
 */
export const wallet = {
  apple: Boolean(process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID),
  google: Boolean(process.env.GOOGLE_WALLET_ISSUER_ID),
};
