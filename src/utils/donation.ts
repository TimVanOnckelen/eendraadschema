/**
 * Link naar een donatiepagina (bv. een Stripe Payment Link), in te stellen via
 * de env var VITE_DONATION_URL tijdens de build. Zonder (geldige) link toont de
 * app geen donatieknop.
 */
export function getDonationUrl(): string | null {
  const raw = import.meta.env.VITE_DONATION_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    // Enkel https: voorkomt javascript:-links en onbeveiligde betaalpagina's.
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}
