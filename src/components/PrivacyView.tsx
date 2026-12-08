/**
 * PrivacyView - privacy- en cookieverklaring (GDPR art. 13 / art. 129 WEC)
 *
 * Optionele gegevens die niet in de publieke broncode horen (adres,
 * ondernemingsnummer) worden bij het builden ingelezen uit
 * omgevingsvariabelen, bv. ingesteld in het Vercel-dashboard:
 *   VITE_OPERATOR_NAME, VITE_OPERATOR_EMAIL, VITE_OPERATOR_ADDRESS, VITE_OPERATOR_VAT
 */

import React from 'react';
import { Icon } from './Icon';

const LAST_UPDATED = '8 december 2026';

const env = import.meta.env;
const operatorName = env.VITE_OPERATOR_NAME?.trim() || 'Tim Van Onckelen';
const operatorEmail = env.VITE_OPERATOR_EMAIL?.trim() || 'tim@xeweb.be';
const operatorAddress = env.VITE_OPERATOR_ADDRESS?.trim();
const operatorVat = env.VITE_OPERATOR_VAT?.trim();
const driveEnabled = Boolean(env.VITE_GOOGLE_CLIENT_ID?.trim());
const usesCloudflare = env.VITE_CLOUDFLARE?.trim().toLowerCase() === 'true';
const usesCloudflareAnalytics = usesCloudflare && env.VITE_CLOUDFLARE_ANALYTICS?.trim().toLowerCase() === 'true';

// Technische beveiligingscookies die Cloudflare kan plaatsen (afhankelijk van de
// ingeschakelde beveiliging). Strikt noodzakelijk: geen toestemming vereist.
const cloudflareCookies: { key: string; where: string; purpose: string }[] = [
  { key: '__cf_bm', where: 'Cookie (Cloudflare, 30 min.)', purpose: 'Onderscheidt mensen van kwaadaardige bots (beveiliging). Bevat geen gegevens waarmee je gevolgd wordt.' },
  { key: 'cf_clearance', where: 'Cookie (Cloudflare)', purpose: 'Onthoudt dat je een beveiligingscontrole hebt doorstaan, zodat je die niet opnieuw krijgt.' },
  { key: '_cfuvid', where: 'Cookie (Cloudflare, sessie)', purpose: 'Bescherming tegen overbelasting (rate limiting).' },
];

const localItems: { key: string; where: string; purpose: string }[] = [
  { key: 'DB_EDS', where: 'IndexedDB', purpose: 'Automatische back-up van je laatste schema, zodat je werk niet verloren gaat bij een crash of het sluiten van het venster.' },
  { key: 'appDocStorage', where: 'localStorage', purpose: 'Instellingen en welke helptips je al gezien hebt.' },
  { key: 'eendraadschema-theme', where: 'localStorage', purpose: 'Je keuze voor licht of donker thema.' },
  { key: 'editor-left-width / editor-right-width', where: 'localStorage', purpose: 'Breedte van de panelen in de editor.' },
  { key: 'sitplan.showGrid', where: 'localStorage', purpose: 'Of het raster in het situatieschema aan staat.' },
];

export const PrivacyView: React.FC = () => {
  return (
    <div className="page">
      <div className="page-inner narrow">
        <header className="page-header">
          <p className="page-eyebrow">Privacy</p>
          <h1 className="page-title">Privacy- en cookieverklaring</h1>
          <p className="page-subtitle">
            Kort samengevat: geen cookies, geen tracking, geen reclame. Je schema's blijven op je eigen toestel.
          </p>
        </header>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="info" />Wie is verantwoordelijk?</h3>
            <p>
              Deze online versie van Eendraadschema wordt beheerd door:<br />
              <strong>{operatorName}</strong><br />
              {operatorAddress && (<>{operatorAddress}<br /></>)}
              {operatorVat && (<>Ondernemingsnummer: {operatorVat}<br /></>)}
              E-mail: <a href={`mailto:${operatorEmail}`}>{operatorEmail}</a>
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="shield" />Cookies</h3>
            {usesCloudflare ? (
              <p>
                Deze website plaatst <strong>geen analytische, advertentie- of trackingcookies</strong>. Onze
                beveiligingsdienst Cloudflare kan wel enkele technische cookies plaatsen om de website tegen
                aanvallen en misbruik te beschermen. Die zijn strikt noodzakelijk; daarom krijg je geen
                cookiebanner te zien.
              </p>
            ) : (
              <p>
                Deze website plaatst <strong>geen cookies</strong>: geen analytische, geen advertentie- en geen
                trackingcookies. Daarom krijg je ook geen cookiebanner te zien.
              </p>
            )}
            <p>
              Om de applicatie te laten werken bewaren we wel enkele gegevens <strong>lokaal in je browser</strong>.
              Die worden nooit naar ons of naar derden verstuurd en zijn strikt noodzakelijk voor de dienst die je
              zelf vraagt, of onthouden een voorkeur die je zelf instelt. Daarvoor is geen toestemming nodig
              (art. 129 Wet Elektronische Communicatie).
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table className="privacy-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9em' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--border)' }}>Naam</th>
                    <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--border)' }}>Type</th>
                    <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--border)' }}>Doel</th>
                  </tr>
                </thead>
                <tbody>
                  {[...(usesCloudflare ? cloudflareCookies : []), ...localItems].map((item) => (
                    <tr key={item.key}>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', verticalAlign: 'top' }}><code>{item.key}</code></td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', verticalAlign: 'top' }}>{item.where}</td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', verticalAlign: 'top' }}>{item.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="meta-text">
              Je kan deze gegevens op elk moment wissen via de instellingen van je browser
              ("Websitegegevens wissen"). Let op: dan verdwijnt ook de automatische back-up.
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="file" />Je schema's</h3>
            <p>
              Schema's worden volledig in je browser getekend en verwerkt. Ze worden niet naar onze server
              gestuurd. Opslaan gebeurt op je eigen computer
              {driveEnabled ? ', of in je eigen Google Drive als je daar zelf voor kiest' : ''}.
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="cloud" />Hosting</h3>
            <p>
              De website wordt gehost door <strong>Vercel Inc.</strong> (San Francisco, VS). Zoals bij elke
              website ontvangt de server bij het laden van de pagina technische gegevens: je IP-adres,
              browsertype, de opgevraagde pagina en het tijdstip. Die gegevens zijn nodig om de website te
              kunnen tonen en te beveiligen (gerechtvaardigd belang, art. 6.1.f AVG), worden niet gebruikt
              om je te volgen en worden door Vercel slechts beperkte tijd in serverlogs bewaard.
            </p>
            <p>
              Vercel verwerkt deze gegevens als verwerker. Doorgifte naar de VS gebeurt op basis van het
              EU-US Data Privacy Framework en de standaardcontractbepalingen in de verwerkersovereenkomst van
              Vercel. Meer info: <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">privacybeleid van Vercel</a>.
            </p>
            {usesCloudflare && (
              <p>
                Het verkeer naar de website loopt via <strong>Cloudflare Inc.</strong> (San Francisco, VS), dat de
                website versnelt en beschermt tegen aanvallen. Cloudflare verwerkt daarvoor dezelfde technische
                gegevens (zoals je IP-adres) als verwerker, op basis van ons gerechtvaardigd belang bij een veilige
                website. Doorgifte naar de VS gebeurt op basis van het EU-US Data Privacy Framework en
                standaardcontractbepalingen. Meer info:{' '}
                <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noreferrer">privacybeleid van Cloudflare</a>.
              </p>
            )}
            {usesCloudflareAnalytics && (
              <p>
                Om te weten hoeveel mensen de tool gebruiken, gebruiken we <strong>Cloudflare Web Analytics</strong>.
                Dat telt bezoeken zonder cookies en zonder lokale opslag, en maakt geen profiel van je over
                websites heen. We zien enkel geanonimiseerde totalen (aantal bezoeken, pagina's, land, browser).
              </p>
            )}
            <p className="meta-text">
              Lettertypes en alle andere onderdelen van de applicatie worden vanaf dezelfde server geladen.
              Er worden geen advertentienetwerken of trackingdiensten van derden gebruikt
              {usesCloudflareAnalytics ? ', buiten de cookieloze bezoekersstatistiek hierboven' : ''}.
            </p>
          </div>
        </section>

        {driveEnabled && (
          <section className="card">
            <div className="card-body">
              <h3 className="card-title"><Icon name="hard-drive" />Google Drive (optioneel)</h3>
              <p>
                Alleen als je zelf kiest voor <em>Openen vanuit / Opslaan in Google Drive</em>, wordt de
                aanmeldmodule van Google geladen en meld je je rechtstreeks bij Google aan. De applicatie vraagt
                enkel toegang tot bestanden die ze zelf aanmaakt of die jij opent (<code>drive.file</code>).
                Het toegangstoken blijft alleen in het geheugen van je browser en wordt niet bewaard of naar ons
                gestuurd. Google treedt daarbij op als zelfstandige verantwoordelijke; zie het{' '}
                <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">privacybeleid van Google</a>.
              </p>
            </div>
          </section>
        )}

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="heart" />Sponsoring, affiliate-links en donaties</h3>
            <p>
              Om de tool gratis te houden kan er op enkele pagina's een duidelijk gemarkeerd sponsorvak staan.
              Dat is een gewone link met een logo dat vanaf deze website wordt geladen: er wordt niets bijgehouden
              en er worden geen gegevens met de sponsor gedeeld. Pas als je zelf op de link klikt, ga je naar de
              website van de sponsor en geldt hun privacybeleid. Sponsorvakken worden nooit mee afgedrukt of
              geëxporteerd.
            </p>
            <p>
              Op de materiaallijst kunnen <strong>affiliate-links</strong> naar een webshop staan, en er kan een link
              naar een donatiepagina zijn. Ook dat zijn gewone links: de webshop of donatiedienst krijgt pas gegevens
              als je zelf doorklikt, en dan geldt hun privacybeleid (de webshop kan dan een cookie plaatsen om de
              commissie toe te kennen).
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="mail" />Contact per e-mail</h3>
            <p>
              Als je ons mailt, gebruiken we je e-mailadres en bericht alleen om je vraag te beantwoorden.
              We bewaren de correspondentie niet langer dan nodig.
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="scale" />Je rechten</h3>
            <p>
              Je hebt het recht op inzage, verbetering, wissing, beperking van en bezwaar tegen de verwerking
              van je persoonsgegevens. Stuur daarvoor een e-mail naar{' '}
              <a href={`mailto:${operatorEmail}`}>{operatorEmail}</a>. Ben je niet tevreden, dan kan je een
              klacht indienen bij de{' '}
              <a href="https://www.gegevensbeschermingsautoriteit.be" target="_blank" rel="noreferrer">Gegevensbeschermingsautoriteit</a>{' '}
              (Drukpersstraat 35, 1000 Brussel).
            </p>
            <p className="meta-text">Laatst bijgewerkt: {LAST_UPDATED}</p>
          </div>
        </section>
      </div>
    </div>
  );
};
