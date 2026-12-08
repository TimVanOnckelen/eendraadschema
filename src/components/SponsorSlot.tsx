/**
 * SponsorSlot - één bescheiden, duidelijk gemarkeerd sponsorvak.
 *
 * Geen cookies, geen tracking, geen externe scripts of afbeeldingen.
 * Wordt nooit afgedrukt of geëxporteerd (klasse no-print + print-CSS).
 */

import React from 'react';
import { getSponsor, showSponsorInvite, SponsorPlace } from '../utils/sponsor';

const contactEmail = import.meta.env.VITE_OPERATOR_EMAIL?.trim() || 'tim@xeweb.be';

interface SponsorSlotProps {
  place: SponsorPlace;
}

export const SponsorSlot: React.FC<SponsorSlotProps> = ({ place }) => {
  const sponsor = getSponsor();

  if (!sponsor) {
    if (!showSponsorInvite() || place === 'materials') return null;
    return (
      <aside className="sponsor-slot sponsor-invite no-print" aria-label="Sponsoring">
        <span className="sponsor-label">Sponsoring</span>
        <p className="sponsor-text">
          Deze tool is gratis en reclamevrij. Wil je als bedrijf het project steunen en hier vermeld worden?{' '}
          <a href={`mailto:${contactEmail}?subject=Sponsoring%20Eendraadschema`}>Neem contact op</a>.
        </p>
      </aside>
    );
  }

  if (!sponsor.places.includes(place)) return null;

  const logo = sponsor.logo ? (
    <img className="sponsor-logo" src={sponsor.logo} alt={sponsor.name} />
  ) : (
    <strong className="sponsor-name">{sponsor.name}</strong>
  );

  return (
    <aside className="sponsor-slot no-print" aria-label={`Gesponsord door ${sponsor.name}`}>
      <span className="sponsor-label">Gesponsord</span>
      <div className="sponsor-content">
        {sponsor.url ? (
          <a href={sponsor.url} target="_blank" rel="sponsored noopener noreferrer" className="sponsor-logo-link">
            {logo}
          </a>
        ) : (
          logo
        )}
        {sponsor.text && <p className="sponsor-text">{sponsor.text}</p>}
        {sponsor.url && (
          <a href={sponsor.url} target="_blank" rel="sponsored noopener noreferrer" className="sponsor-cta">
            {sponsor.cta}
          </a>
        )}
      </div>
    </aside>
  );
};
