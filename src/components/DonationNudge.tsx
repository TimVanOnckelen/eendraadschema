/**
 * DonationNudge - kleine, niet-blokkerende melding na een succesmoment.
 * Wanneer die verschijnt, bepaalt src/utils/donation.ts.
 */

import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import {
  DONATION_NUDGE_EVENT,
  getDonationUrl,
  neverShowDonationNudge,
  noteDonateClicked,
} from '../utils/donation';

export const DonationNudge: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const donationUrl = getDonationUrl();

  useEffect(() => {
    const show = () => setVisible(true);
    window.addEventListener(DONATION_NUDGE_EVENT, show);
    return () => window.removeEventListener(DONATION_NUDGE_EVENT, show);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setVisible(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!visible || !donationUrl) return null;

  return (
    <div className="donation-nudge" role="status" aria-live="polite">
      <button
        type="button"
        className="donation-nudge-close"
        aria-label="Sluiten"
        onClick={() => setVisible(false)}
      >
        <Icon name="x" size={14} />
      </button>
      <div className="donation-nudge-title">
        <Icon name="heart" size={16} />
        Fijn dat Eendraadschema je helpt!
      </div>
      <p>
        De tool is gratis en zonder reclame, en wordt in vrije tijd verder ontwikkeld.
        Een kleine bijdrage helpt om dat zo te houden.
      </p>
      <div className="donation-nudge-actions">
        <a
          className="btn btn-primary"
          href={donationUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            noteDonateClicked();
            setVisible(false);
          }}
        >
          Doneren
        </a>
        <button type="button" className="btn btn-ghost" onClick={() => setVisible(false)}>
          Later
        </button>
        <button
          type="button"
          className="btn btn-ghost donation-nudge-never"
          onClick={() => {
            neverShowDonationNudge();
            setVisible(false);
          }}
        >
          Niet meer tonen
        </button>
      </div>
    </div>
  );
};

export default DonationNudge;
