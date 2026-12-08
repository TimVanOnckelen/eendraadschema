/**
 * Donaties: link en een bescheiden "bedankmoment".
 *
 * De link komt uit de env var VITE_DONATION_URL (bv. een Stripe Payment Link).
 * Zonder geldige https-link toont de app nergens een donatieknop.
 *
 * Het bedankmoment is een kleine melding na een succes (PDF gemaakt, schema
 * opgeslagen). Om niet opdringerig te zijn:
 *  - pas vanaf het derde succesmoment;
 *  - hoogstens één keer per 60 dagen;
 *  - een jaar niet meer na een klik op "Doneren";
 *  - nooit meer na "Niet meer tonen".
 */

const STORAGE_KEY = 'eendraadschema-donation';
export const DONATION_NUDGE_EVENT = 'eendraadschema-donation-nudge';

const MIN_SUCCESS_MOMENTS = 3;
const DAY = 24 * 60 * 60 * 1000;
const NUDGE_INTERVAL = 60 * DAY;
const AFTER_DONATION_PAUSE = 365 * DAY;

interface DonationState {
  successCount: number;
  lastShownAt: number | null;
  donateClickedAt: number | null;
  neverShow: boolean;
}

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

function readState(): DonationState {
  const fallback: DonationState = { successCount: 0, lastShownAt: null, donateClickedAt: null, neverShow: false };
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? { ...fallback, ...parsed } : fallback;
  } catch {
    return fallback;
  }
}

function writeState(next: DonationState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Geen opslag beschikbaar (bv. privévenster): dan tonen we gewoon niets extra.
  }
}

/**
 * Meld een succesmoment. Als alle voorwaarden voldaan zijn, vraagt dit de app
 * om het bedankmoment te tonen (via een window-event).
 */
export function noteSuccessMoment(): void {
  if (!getDonationUrl() || typeof window === 'undefined') return;
  const state = readState();
  state.successCount += 1;
  const now = Date.now();
  const eligible =
    !state.neverShow &&
    state.successCount >= MIN_SUCCESS_MOMENTS &&
    (state.lastShownAt === null || now - state.lastShownAt > NUDGE_INTERVAL) &&
    (state.donateClickedAt === null || now - state.donateClickedAt > AFTER_DONATION_PAUSE);
  if (eligible) state.lastShownAt = now;
  writeState(state);
  if (eligible) window.dispatchEvent(new Event(DONATION_NUDGE_EVENT));
}

/** Iemand klikte op een donatieknop: een jaar lang geen bedankmoment meer. */
export function noteDonateClicked(): void {
  writeState({ ...readState(), donateClickedAt: Date.now() });
}

/** "Niet meer tonen": het bedankmoment verschijnt nooit meer (de knoppen blijven). */
export function neverShowDonationNudge(): void {
  writeState({ ...readState(), neverShow: true });
}
