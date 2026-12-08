/**
 * ContactView - React component for contact/info page
 */

import React from 'react';
import { Icon } from './Icon';
import { getDonationUrl, noteDonateClicked } from '../utils/donation';

export const ContactView: React.FC = () => {
  const donationUrl = getDonationUrl();
  return (
    <div className="page">
      <div className="page-inner narrow">
        <header className="page-header">
          <p className="page-eyebrow">Info</p>
          <h1 className="page-title">Een eéndraadschema tekenen</h1>
          <p className="page-subtitle">
            Een gratis tool om elektrische installatieschema's te maken.
          </p>
        </header>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="sparkle" />Wat is er nieuw</h3>

            <p className="info-release"><strong>Nieuw</strong></p>
            <ul>
              <li><strong>Materiaallijst:</strong> een nieuw tabblad stelt automatisch een lijst op van beveiligingen, kabels, contactdozen, schakelaars, lichtpunten en toestellen uit het eendraadschema. Je kan aantallen aanpassen, kabellengtes en prijzen invullen en eigen regels toevoegen. De lijst wordt mee opgeslagen en kan als CSV geëxporteerd of afgedrukt worden.</li>
              <li><strong>Verbruiker verticaal tekenen:</strong> een kring met slechts één verbruiker (bv. vaatwasmachine of pomp) kan die verbruiker in het verlengde van de kring tekenen. Zo worden schema's met veel aparte kringen een stuk smaller.</li>
            </ul>

            <p className="info-release"><strong>Versie 1.4.0</strong></p>
            <ul>
              <li><strong>Situatieschema herwerkt:</strong> correct zoomen en scrollen (Ctrl + scrollwiel rond de muis, spatie of middelste muisknop om te verschuiven), betrouwbaar slepen ook ingezoomd, selectierechthoek, raster met vastklikken en muren, ramen en deuren tekenen op een plattegrond.</li>
              <li><strong>Volledig bruikbaar op gsm en tablet:</strong> de interface past zich aan kleine schermen en aanraakbediening aan.</li>
              <li><strong>Nieuw uiterlijk:</strong> een rustig, neutraal kleurenpalet met één accentkleur en een nieuwe, eenvoudige iconenset, in licht én donker thema.</li>
            </ul>

            <p className="info-release"><strong>Versie 1.3.0</strong></p>
            <ul>
              <li><strong>MCP-server:</strong> laat Claude Desktop of Claude Code je schema's lezen en bewerken, met uitgebreidere tools om het schema op te bouwen.</li>
            </ul>

            <p className="info-release"><strong>Versie 1.2.0</strong></p>
            <ul>
              <li><strong>Google Drive:</strong> schema's rechtstreeks openen en opslaan in Google Drive, met een duidelijke keuze van opslaglocatie.</li>
              <li><strong>Elementen aanwijzen in het schema:</strong> bij het overgaan met de muis zie je de omtrek van een element en je kan het rechtstreeks aanklikken.</li>
              <li><strong>Vlotter zoomen</strong> met trackpad en scrollwiel, en heel wat verbeteringen aan kabelwissels in kringen.</li>
            </ul>

            <p className="info-release"><strong>Versie 1.1.0</strong></p>
            <ul>
              <li><strong>Contextmenu in de hiërarchie:</strong> rechtsklik op een element voor snelle acties zoals toevoegen, verplaatsen, dupliceren, wijzigen en verwijderen.</li>
              <li><strong>Drag-and-drop verbeterd</strong> en het bovenliggend element is aanpasbaar in het eigenschappenpaneel.</li>
              <li><strong>JSON-bestandsondersteuning</strong> naast het klassieke <code>.eds</code>-formaat.</li>
              <li><strong>Donkere modus.</strong></li>
            </ul>

            <p className="meta-text" style={{ marginTop: '12px' }}>
              <strong>Versies & Updates:</strong> <a target="_blank" href="https://github.com/TimVanOnckelen/eendraadschema/releases" rel="noreferrer">Bekijk alle releases</a>
            </p>
          </div>
        </section>

        {donationUrl && (
          <section className="card">
            <div className="card-body">
              <h3 className="card-title"><Icon name="heart" />Steun dit project</h3>
              <p>
                Eendraadschema is gratis en blijft dat ook. Vind je de tool nuttig? Met een vrijwillige bijdrage
                steun je de verdere ontwikkeling en de hosting. Je krijgt er niets extra voor in de plaats:
                alle functies blijven voor iedereen beschikbaar.
              </p>
              <p>
                <a className="btn btn-primary" href={donationUrl} target="_blank" rel="noopener noreferrer" onClick={noteDonateClicked}>
                  <Icon name="heart" />Doneren
                </a>
              </p>
            </div>
          </section>
        )}

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="mail" />Contact & Feedback</h3>
            <p>
              Voor vragen, suggesties of het melden van bugs:<br />
              <strong>Email:</strong> <a href="mailto:tim@xeweb.be">tim@xeweb.be</a><br />
              <strong>GitHub Issues:</strong> <a target="_blank" href="https://github.com/TimVanOnckelen/eendraadschema/issues" rel="noreferrer">github.com/TimVanOnckelen/eendraadschema</a>
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="eye-off" />Privacy</h3>
            <p>
              Je schema's blijven op je eigen toestel of in je eigen Google Drive. De app zet zelf geen cookies
              en gebruikt geen analytics of trackers.
            </p>
            <p>
              <a href="privacy.html" target="_blank" rel="noopener">Lees de volledige privacyverklaring</a>
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="scale" />Licentie</h3>
            <p>
              Deze software is uitgebracht onder de GNU General Public License v3 (GPLv3).<br />
              Zie het <a href="LICENSE.md" target="_blank" rel="noreferrer">LICENSE.md</a> bestand voor meer details.
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 className="card-title"><Icon name="heart" />Dankwoord</h3>
            <p>
              Deze applicatie is gebouwd op het fundament van <a href="https://eendraadschema.goethals-jacobs.be/" target='_blank' rel="noreferrer">Ivan Goethals'</a> originele eendraadschema-tool.
              Dank aan Ivan voor het creëren van deze essentiële tool voor elektrische installaties volgens de Belgische normen.
            </p>
            <p className="meta-text">
              <strong>Origineel werk:</strong> Ivan Goethals<br />
              <strong>Aangepast versie:</strong> Tim Van Onckelen
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
