/** Public URL of a shop's logo, or null. The ?v= changes on every upload, so it can be cached forever. */
export const logoPath = (m: { id: string; logoAt: Date | null }) =>
  m.logoAt ? `/api/logo/${m.id}?v=${m.logoAt.getTime()}` : null;

/** Largest upload we accept. The browser resizes to 512x512 first, so real files are far smaller. */
export const LOGO_MAX_BYTES = 400_000;
