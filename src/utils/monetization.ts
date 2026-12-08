/**
 * Donaties en affiliate-links, ingesteld via omgevingsvariabelen (Vercel).
 * Niets ingesteld = niets zichtbaar.
 *
 *   VITE_DONATE_URL       Link naar je donatiepagina (Ko-fi, Buy Me a Coffee,
 *                         Stripe/Mollie-betaallink, ...)
 *   VITE_DONATE_LABEL     Knoptekst, standaard "Trakteer op een koffie"
 *
 *   VITE_SHOP_NAME        Naam van de webshop, bv. "bol.com"
 *   VITE_SHOP_SEARCH_URL  Zoek-URL met je affiliate-code. Plaatshouders:
 *                           {q}   zoekterm, één keer URL-gecodeerd
 *                           {qq}  zoekterm, twee keer gecodeerd (nodig als de
 *                                 zoek-URL zelf als parameter in een
 *                                 affiliate-deeplink zit)
 *                         Voorbeelden:
 *                           https://www.amazon.com.be/s?k={q}&tag=JOUWTAG-21
 *                           https://partner.bol.com/click/click?p=2&t=url&s=SITEID&f=TXL&url=https%3A%2F%2Fwww.bol.com%2Fbe%2Fnl%2Fs%2F%3Fsearchtext%3D{qq}&name=materiaallijst
 */

const env = import.meta.env;

function httpUrl(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  try {
    const url = new URL(v.replace(/\{qq?\}/g, 'x'));
    return url.protocol === 'https:' || url.protocol === 'http:' ? v : undefined;
  } catch {
    return undefined;
  }
}

export function getDonation(): { url: string; label: string } | null {
  const url = httpUrl(env.VITE_DONATE_URL);
  if (!url) return null;
  return { url, label: env.VITE_DONATE_LABEL?.trim() || 'Trakteer op een koffie' };
}

export function getShop(): { name: string; link: (query: string) => string } | null {
  const template = httpUrl(env.VITE_SHOP_SEARCH_URL);
  if (!template || !/\{qq?\}/.test(template)) return null;
  const name = env.VITE_SHOP_NAME?.trim() || 'de webshop';
  return {
    name,
    link: (query: string) => {
      const q = encodeURIComponent(query.trim());
      return template.replace(/\{qq\}/g, encodeURIComponent(q)).replace(/\{q\}/g, q);
    },
  };
}
