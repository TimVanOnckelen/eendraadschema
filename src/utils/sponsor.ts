/**
 * Sponsorconfiguratie.
 *
 * De publieke broncode bevat geen sponsorgegevens: alles komt uit
 * omgevingsvariabelen die je in Vercel (Settings > Environment Variables)
 * instelt. Zonder VITE_SPONSOR_NAME wordt er geen sponsorvak getoond, zodat
 * forks en lokale builds reclamevrij blijven.
 *
 *   VITE_SPONSOR_NAME     Naam van de sponsor (verplicht om het vak te tonen)
 *   VITE_SPONSOR_URL      Link naar de sponsor (https://...)
 *   VITE_SPONSOR_TEXT     Korte tekst (1-2 zinnen)
 *   VITE_SPONSOR_CTA      Tekst van de link, standaard "Meer info"
 *   VITE_SPONSOR_LOGO     Logo als data:-URI (bv. data:image/svg+xml;base64,...)
 *                         of pad op dezelfde site (bv. /sponsor/logo.svg).
 *                         Externe URL's worden genegeerd: die zouden het IP-adres
 *                         van bezoekers naar derden sturen.
 *   VITE_SPONSOR_PLACES   Waar tonen, kommagescheiden: start,materials,contact
 *                         (standaard: start,materials)
 *   VITE_SPONSOR_INVITE   "true" = als er geen sponsor is, een bescheiden
 *                         "Sponsor worden?"-oproep tonen (op start en contact)
 */

export type SponsorPlace = 'start' | 'materials' | 'contact';

export interface SponsorConfig {
  name: string;
  url?: string;
  text?: string;
  cta: string;
  logo?: string;
  places: SponsorPlace[];
}

const env = import.meta.env;

function safeUrl(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function safeLogo(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  if (/^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i.test(v)) return v;
  // Enkel paden op dezelfde site (geen //host of http(s)://)
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v) && !v.startsWith('//')) return v;
  return undefined;
}

function parsePlaces(value: string | undefined): SponsorPlace[] {
  const all: SponsorPlace[] = ['start', 'materials', 'contact'];
  if (!value?.trim()) return ['start', 'materials'];
  return value
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter((p): p is SponsorPlace => (all as string[]).includes(p));
}

export function getSponsor(): SponsorConfig | null {
  const name = env.VITE_SPONSOR_NAME?.trim();
  if (!name) return null;
  return {
    name,
    url: safeUrl(env.VITE_SPONSOR_URL),
    text: env.VITE_SPONSOR_TEXT?.trim() || undefined,
    cta: env.VITE_SPONSOR_CTA?.trim() || 'Meer info',
    logo: safeLogo(env.VITE_SPONSOR_LOGO),
    places: parsePlaces(env.VITE_SPONSOR_PLACES),
  };
}

export function showSponsorInvite(): boolean {
  return env.VITE_SPONSOR_INVITE?.trim().toLowerCase() === 'true';
}
