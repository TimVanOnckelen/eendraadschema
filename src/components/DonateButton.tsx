/**
 * DonateButton - gewone link naar een externe donatiepagina.
 * Geen ingebedde widgets of scripts van derden (privacy/CSP).
 */

import React from 'react';
import { Icon } from './Icon';
import { getDonation } from '../utils/monetization';

interface DonateButtonProps {
  variant?: 'button' | 'card';
}

export const DonateButton: React.FC<DonateButtonProps> = ({ variant = 'button' }) => {
  const donation = getDonation();
  if (!donation) return null;

  const link = (
    <a className="btn btn-primary donate-button no-print" href={donation.url} target="_blank" rel="noopener noreferrer">
      <Icon name="heart" size={15} /> {donation.label}
    </a>
  );

  if (variant === 'button') return link;

  return (
    <section className="card donate-card no-print">
      <div className="card-body">
        <h3 className="card-title"><Icon name="heart" />Steun dit project</h3>
        <p>
          Eendraadschema is gratis, zonder reclame en zonder tracking. Hosting en verdere ontwikkeling kosten
          wel tijd en geld. Heeft de tool je geholpen? Een kleine bijdrage wordt enorm gewaardeerd.
        </p>
        {link}
      </div>
    </section>
  );
};
