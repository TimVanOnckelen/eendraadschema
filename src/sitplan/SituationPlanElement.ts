import { randomId } from "../general";
import { Electro_Item } from "../List_Item/Electro_Item";
import { WallElement, WallType } from "./WallElement";
import {
  FreeformShapeElement,
  FreeformShapeType,
} from "./FreeformShapeElement";
import { WindowElement } from "./WindowElement";
import { DoorElement } from "./DoorElement";
import { dialogAlert } from "../utils/DialogHelpers";

export type AdresLocation = "rechts" | "links" | "boven" | "onder";
export type AdresType = "auto" | "manueel";

/**
 * Maakt SVG-definitie-ID's uniek per symbool.
 * Zonder namespace kan een <use> of url(#pattern) naar een ander symbool op de pagina wijzen.
 */
export function namespaceSituationPlanSvgIds(
  svg: string,
  namespace: string
): string {
  const prefix = `${namespace.replace(/[^a-z0-9_-]/gi, "_")}_`;
  const ids = new Map<string, string>();

  let namespacedSvg = svg.replace(
    /\bid=(["'])([^"']+)\1/g,
    (_match, quote: string, id: string) => {
      const namespacedId = `${prefix}${id}`;
      ids.set(id, namespacedId);
      return `id=${quote}${namespacedId}${quote}`;
    }
  );

  for (const [id, namespacedId] of ids) {
    const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    namespacedSvg = namespacedSvg.replace(
      new RegExp(`#${escapedId}(?=[\\s)"'])`, "g"),
      `#${namespacedId}`
    );
  }

  return namespacedSvg;
}

/** Kleurt alle zwarte symbooldelen en laat witte/transparante delen intact. */
export function colorizeSituationPlanSvg(svg: string, color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return svg;

  const coloredSvg = svg
    .replace(
      /(stroke|fill)\s*=\s*(["'])(?:black|#000(?:000)?|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))\2/gi,
      `$1="${color}"`
    )
    .replace(
      /(stroke|fill)\s*:\s*(?:black|#000(?:000)?|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))(?=\s*[;"'])/gi,
      `$1:${color}`
    );

  // SVG-tekst zonder expliciete fill erft anders altijd zwart.
  return `<g fill="${color}">${coloredSvg}</g>`;
}

/**
 * Class SituationPlanElement
 *
 * Deze class refereert naar de volgende globale variabelen:
 * - globalThis.structure
 * - globalThis.SITPLANVIEW_DEFAULT_SCALE
 */

export class SituationPlanElement {
  // -- Identificatie --
  public id: string; //unieke identificatie van het element
  private electroItemId: number | null = null; // Referentie naar het electro-element in de datastructuur indien van toepassing
  private wallElement: WallElement | null = null; // Referentie naar een muur element indien het een muur is
  private windowElement: WindowElement | null = null; // Referentie naar een raam element indien het een raam is
  private doorElement: DoorElement | null = null; // Referentie naar een deur element indien het een deur is
  private freeformShapeElement: FreeformShapeElement | null = null; // Referentie naar een vrije vorm indien het een vrije vorm is

  // -- Basis eigenschappen van het element zelf --
  public boxref: HTMLDivElement | null = null; // Referentie naar het DIV document in de browser waar het element wordt afgebeeld
  public svg: string = ""; /* SVG content van het element indien van toepassing
                                Indien electroItemId == null dan is dit de SVG content van het element zelf
                                Indien electroItemId != null dan is dit de laatste geladen SVG content van het electro-element
                                Altijd te verifiëren dat deze niet leeg is en evenueel een update forceren */

  // -- Basis eigenschappen van het label --
  //    adres gegevens zijn private gedefinieerd omwille van consistentie (bvb adres kan leeg gelaten worden als het type auto is)

  public boxlabelref = null; // Referentie naar het DIV document in de browser waar het label wordt afgebeeld

  private adrestype: string | null = null;
  private adres: string | null = null;
  private adreslocation: AdresLocation = "rechts";

  // -- Positionering van het element zelf --
  public page: number = 1; //pagina waarop het element zich bevindt
  public posx: number = 0; //center positie-x in het schema
  public posy: number = 0; //center positie-y in het schema
  public sizex: number = 0; //breedte
  public sizey: number = 0; //hoogte

  public rotate: number = 0;
  private scale: number = globalThis.SITPLANVIEW_DEFAULT_SCALE;

  // -- Positionering van het label --
  public labelposx = 0;
  public labelposy = 0;
  public labelfontsize = 11;

  // -- Vrij geplaatst label --
  //    Indien labelfree true is, staat het label los van adreslocation en van de rotatie van het symbool.
  //    De positie wordt dan bepaald door een offset van het midden van het label t.o.v. het midden van het symbool.
  public labelfree = false;
  public labeloffsetx = 0;
  public labeloffsety = 0;
  public labelrotate = 0; // rotatie van het label zelf in graden, onafhankelijk van de rotatie van het symbool

  // -- Een vlag om de situationplanview te laten weten dat de box content moet geupdated worden
  public needsViewUpdate = false;

  // -- Een vlag voor verplaatsbaarheid
  public movable = true;

  /**
   * Constructor
   */

  constructor() {
    this.id = randomId("SP_");
  }

  public setscale(scale: number) {
    // Bouwelementen (muren, ramen, deuren, vormen) worden altijd op ware grootte getekend.
    // Hun afmetingen worden rechtstreeks via sizex/sizey aangepast.
    if (this.isBuildingElement()) {
      this.scale = 1;
      return;
    }
    this.scale = scale;
    this.needsViewUpdate = true;
  }

  /**
   * Geeft true terug indien het element een bouwelement is (muur, raam, deur of vrije vorm).
   */
  isBuildingElement(): boolean {
    return (
      this.wallElement != null ||
      this.windowElement != null ||
      this.doorElement != null ||
      this.freeformShapeElement != null
    );
  }

  /**
   * Geeft het onderliggende bouwelement terug (muur, raam, deur of vrije vorm) of null.
   */
  getBuildingShape():
    | WallElement
    | WindowElement
    | DoorElement
    | FreeformShapeElement
    | null {
    return (
      this.wallElement ??
      this.windowElement ??
      this.doorElement ??
      this.freeformShapeElement ??
      null
    );
  }

  /**
   * Zet positie, afmetingen en rotatie van een bouwelement in één keer.
   * Positie is het middelpunt van het element.
   */
  setBuildingGeometry(geometry: {
    posx?: number;
    posy?: number;
    width?: number;
    height?: number;
    rotate?: number;
  }) {
    const shape = this.getBuildingShape();
    if (!shape) return;
    if (geometry.posx != null && isFinite(geometry.posx)) this.posx = geometry.posx;
    if (geometry.posy != null && isFinite(geometry.posy)) this.posy = geometry.posy;
    if (geometry.width != null && isFinite(geometry.width))
      this.sizex = Math.max(1, geometry.width);
    if (geometry.height != null && isFinite(geometry.height))
      this.sizey = Math.max(1, geometry.height);
    if (geometry.rotate != null && isFinite(geometry.rotate))
      this.rotate = ((geometry.rotate % 360) + 360) % 360;
    this.syncBuildingShape();
  }

  /**
   * Synchroniseert de gegevens van het bouwelement (x, y, breedte, hoogte, rotatie, svg)
   * met de canonieke gegevens van dit element (posx, posy, sizex, sizey, rotate).
   */
  syncBuildingShape() {
    const shape = this.getBuildingShape();
    if (!shape) return;
    this.scale = 1;
    shape.width = this.sizex;
    shape.height = this.sizey;
    shape.x = this.posx - this.sizex / 2;
    shape.y = this.posy - this.sizey / 2;
    shape.rotate = this.rotate;
    shape.page = this.page;
    const svg = shape.toSVG();
    // Enkel opnieuw tekenen als de inhoud effectief wijzigde (vermijdt onnodig herschrijven van de DOM)
    if (svg !== this.svg) {
      this.svg = svg;
      this.needsViewUpdate = true;
    }
  }

  public getscale(): number {
    return this.scale;
  }

  /**
   * isEendraadschemaSymbool
   *
   * Controleer of het element een geldig electro-element is
   * Hiervoor is een geldige electroItemId nodig en moet het element in de datastructuur voorkomen.
   *
   * @returns boolean
   */

  isEendraadschemaSymbool(): boolean {
    if (this.electroItemId != null) {
      return (
        globalThis.structure.getElectroItemById(this.electroItemId) != null
      );
    }
    return false;
  }

  /**
   * isWall
   *
   * Controleer of het element een muur is
   *
   * @returns boolean
   */

  isWall(): boolean {
    return this.wallElement != null;
  }

  /**
   * getWallElement
   *
   * @returns WallElement | null - Het muur element indien het een muur is, anders null
   */

  getWallElement(): WallElement | null {
    return this.wallElement;
  }

  /**
   * setWallElement
   *
   * @param wallElement WallElement - Het muur element
   */

  setWallElement(wallElement: WallElement) {
    this.wallElement = wallElement;
    this.electroItemId = null; // Een muur kan geen electro element zijn
    this.windowElement = null; // Een muur kan geen raam zijn
    this.doorElement = null; // Een muur kan geen deur zijn
    this.freeformShapeElement = null; // Een muur kan geen vrije vorm zijn

    // Synchronize position and size
    this.posx = wallElement.x + wallElement.width / 2;
    this.posy = wallElement.y + wallElement.height / 2;
    this.sizex = wallElement.width;
    this.sizey = wallElement.height;
    this.page = wallElement.page;
    this.rotate = wallElement.rotate || 0;
    this.scale = 1;
    this.svg = wallElement.toSVG();
    this.needsViewUpdate = true;
  }

  /**
   * isWindow
   *
   * Controleer of het element een raam is
   *
   * @returns boolean
   */

  isWindow(): boolean {
    return this.windowElement != null;
  }

  /**
   * getWindowElement
   *
   * @returns WindowElement | null - Het raam element indien het een raam is, anders null
   */

  getWindowElement(): WindowElement | null {
    return this.windowElement;
  }

  /**
   * setWindowElement
   *
   * @param windowElement WindowElement - Het raam element
   */

  setWindowElement(windowElement: WindowElement) {
    this.windowElement = windowElement;
    this.electroItemId = null; // Een raam kan geen electro element zijn
    this.wallElement = null; // Een raam kan geen muur zijn
    this.doorElement = null; // Een raam kan geen deur zijn
    this.freeformShapeElement = null; // Een raam kan geen vrije vorm zijn

    // Synchronize position and size
    this.posx = windowElement.x + windowElement.width / 2;
    this.posy = windowElement.y + windowElement.height / 2;
    this.sizex = windowElement.width;
    this.sizey = windowElement.height;
    this.page = windowElement.page;
    this.rotate = windowElement.rotate || 0;
    this.scale = 1;
    this.svg = windowElement.toSVG();
    this.needsViewUpdate = true;
  }

  /**
   * isDoor
   *
   * Controleer of het element een deur is
   *
   * @returns boolean
   */

  isDoor(): boolean {
    return this.doorElement != null;
  }

  /**
   * getDoorElement
   *
   * @returns DoorElement | null - Het deur element indien het een deur is, anders null
   */

  getDoorElement(): DoorElement | null {
    return this.doorElement;
  }

  /**
   * setDoorElement
   *
   * @param doorElement DoorElement - Het deur element
   */

  setDoorElement(doorElement: DoorElement) {
    this.doorElement = doorElement;
    this.electroItemId = null; // Een deur kan geen electro element zijn
    this.wallElement = null; // Een deur kan geen muur zijn
    this.windowElement = null; // Een deur kan geen raam zijn
    this.freeformShapeElement = null; // Een deur kan geen vrije vorm zijn

    // Synchronize position and size
    this.posx = doorElement.x + doorElement.width / 2;
    this.posy = doorElement.y + doorElement.height / 2;
    this.sizex = doorElement.width;
    this.sizey = doorElement.height;
    this.page = doorElement.page;
    this.rotate = doorElement.rotate || 0;
    this.scale = 1;
    this.svg = doorElement.toSVG();
    this.needsViewUpdate = true;
  }

  /**
   * isFreeformShape
   *
   * Controleer of het element een vrije vorm is
   *
   * @returns boolean
   */

  isFreeformShape(): boolean {
    return this.freeformShapeElement != null;
  }

  /**
   * getFreeformShapeElement
   *
   * @returns FreeformShapeElement | null - Het vrije vorm element indien het een vrije vorm is, anders null
   */

  getFreeformShapeElement(): FreeformShapeElement | null {
    return this.freeformShapeElement;
  }

  /**
   * setFreeformShapeElement
   *
   * @param freeformShapeElement FreeformShapeElement - Het vrije vorm element
   */

  setFreeformShapeElement(freeformShapeElement: FreeformShapeElement) {
    this.freeformShapeElement = freeformShapeElement;
    this.electroItemId = null; // Een vrije vorm kan geen electro element zijn
    this.wallElement = null; // Een vrije vorm kan geen muur zijn
    this.windowElement = null; // Een vrije vorm kan geen raam zijn
    this.doorElement = null; // Een vrije vorm kan geen deur zijn

    // Synchronize position and size
    this.posx = freeformShapeElement.x + freeformShapeElement.width / 2;
    this.posy = freeformShapeElement.y + freeformShapeElement.height / 2;
    this.sizex = freeformShapeElement.width;
    this.sizey = freeformShapeElement.height;
    this.page = freeformShapeElement.page;
    this.rotate = freeformShapeElement.rotate || 0;
    this.scale = 1;
    this.svg = freeformShapeElement.toSVG();
    this.needsViewUpdate = true;
  }

  /**
   * rotates360degrees
   *
   * Per default wordt er vanuit gegaan dat bij rotatie over rotatiehoeken alpha tussen 90 en 270 graden deze rotatie kan vervangen worden.
   * door een rotatie over alpha-180 graden.  Om een voorbeeld te geven, een batterij roteren over 180 graden heeft geen zin, dat blijft het originele symbool.
   *
   * Voor bepaalde elementen is dit niet het geval. Een contactdoos gedraaid over 180 graden moet de opening naar rechts hebben in plaats van naar links.
   * Deze functie geeft true terug indien een volledige rotatie nodig is.
   *
   * @returns boolean
   *
   * TODO: functie verplaatsen naar Electro_Item
   */

  private static readonly ROTATES_360_DEGREES_TYPES = new Set([
    "Contactdoos",
    "Lichtpunt",
    "Drukknop",
    "Media",
    "Schakelaars",
    "Lichtcircuit",
    "Bord",
    "Bel",
  ]);

  isEDSSymbolAndRotates360degrees(): boolean {
    if (this.isEendraadschemaSymbool()) {
      let electroElement: Electro_Item =
        globalThis.structure.getElectroItemById(this.electroItemId);
      if (electroElement != null) {
        let type = electroElement.getType();
        return SituationPlanElement.ROTATES_360_DEGREES_TYPES.has(type);
      }
      return false;
    }
    return false;
  }

  /**
   * setAdres
   *
   * @param adrestype string : 'auto' of 'manueel'
   * @param adres string : Indien manueel, het adres. Indien auto wordt deze genegeerd en this.adres altijd op null gezet.
   * @param adreslocation string: 'rechts' of 'links' of 'boven' of 'onder'
   */

  setAdres(adrestype: AdresType, adres: string, adreslocation: AdresLocation) {
    this.adrestype = adrestype;
    this.adreslocation = adreslocation;
    if (this.adrestype === "manueel") this.adres = adres;
    else this.adres = null;
  }

  /**
   * setAdresLocation
   *
   * @param adreslocation string: 'rechts' of 'links' of 'boven' of 'onder'
   */

  setAdresLocation(adreslocation: AdresLocation) {
    this.adreslocation = adreslocation;
  }

  /**
   * getAdresType
   *
   * @returns string : 'auto' of 'manueel'
   */

  getAdresType(): string {
    return this.adrestype;
  }

  /**
   * getAdres
   *
   * @returns string : adres
   */

  getAdres(): string {
    if (!this.isEendraadschemaSymbool()) return ""; // Geen adres voor niet-elektro-elementen

    let element = globalThis.structure.getElectroItemById(this.electroItemId);
    if (element == null) return ""; // zou redundant moeten zijn want we controleerden al in isEendraadschemaSymbool

    if (this.adrestype === "auto") {
      return element.getReadableAdres();
    } else {
      return this.adres ?? "";
    }
  }

  /**
   * getAdresLocation
   *
   * @returns 'rechts'|'links'|'boven'|'onder'
   */

  getAdresLocation(): AdresLocation {
    return this.adreslocation;
  }

  /**
   * setElectroItemId
   *
   * @param electroItemId number : id van het electroitem in structure
   *
   * TODO: zou beter een private functie zijn en niet worden aangeroepen vanuit SituationPlan en SituationPlanView
   */

  setElectroItemId(electroItemId: number) {
    this.electroItemId = electroItemId;
  }

  /**
   * getElectroItemId
   *
   * @returns number : id van het electroitem in structure
   */

  getElectroItemId(): number | null {
    if (this.isEendraadschemaSymbool()) return this.electroItemId;
    else return null;
  }

  /** Geeft de stabiele kring-ID van dit elektrosymbool terug. */
  getKringId(): number | null {
    if (!this.isEendraadschemaSymbool()) return null;
    return globalThis.structure.findKringId(this.electroItemId);
  }

  /** Geeft de ingestelde kringkleur van dit elektrosymbool terug. */
  getKringColor(): string | null {
    return globalThis.structure.sitplan?.getKringColor(this.getKringId()) ?? null;
  }

  /**
   * updateElectroItemSVG
   *
   * @param svg string : nieuwe gegenereerde SVG door het electro-element
   * @param width number : breedte van de SVG zonder schaling en rotatie, indien niet gegeven wordt de breedte gezocht met functie getSizeFromString
   * @param height number : hoogte van de SVG zonder schaling en rotatie
   */

  updateElectroItemSVG(
    svg: string,
    width: number | undefined = undefined,
    height: number | undefined = undefined
  ) {
    // Set the SVG string and update the size, this only works with an electro item
    if (this.isEendraadschemaSymbool()) {
      if (this.svg !== svg) {
        // This works because when saving to a file, svg is set to '' so an update will be triggered here
        this.needsViewUpdate = true;
        this.svg = svg;
        if (width != null) this.sizex = width;
        if (height != null) this.sizey = height;
        if (width == null || height == null) this.getSizeFromString();
      }
    }
  }

  /**
   * getUnscaledSVGifNotElectroItem
   *
   * @returns string : SVG content van het element op voorwaarde dat het geen electro-element is
   */

  getUnscaledSVGifNotElectroItem() {
    // cleanSVG(): Deze functie is nodig omdat gebleken is dat de print SVG commando's in jsPDF niet overweg kunnen met SVG's die niet dadelijk beginnen met '<svg'

    const cleanSVG = () => {
      if (this.svg == null) this.svg = "";
      else {
        const index = this.svg.indexOf("<svg");
        if (index !== -1) this.svg = this.svg.substring(index);
      }
    };

    if (!this.isEendraadschemaSymbool()) {
      cleanSVG();
      return this.svg;
    } else {
      return "";
    }
  }

  /**
   * berekenAfbeeldingsRotatieEnSpiegeling
   *
   * Deze functie berekent de rotatie en spiegeling voor een afbeelding.
   *
   * @returns {[number, boolean]} - Een array met de rotatiehoek en een boolean die aangeeft of de afbeelding gespiegeld moet worden.
   */
  public berekenAfbeeldingsRotatieEnSpiegeling = (): [number, boolean] => {
    // Eerst testen we of het een schakelaar is die we niet in legacy afbeelden
    if (globalThis.structure.properties.legacySchakelaars == false) {
      if (this.isEendraadschemaSymbool()) {
        let electroItem = globalThis.structure.getElectroItemById(
          this.electroItemId
        );
        if (electroItem != null) {
          if (
            electroItem.props.type == "Schakelaars" &&
            (electroItem.props.aantal_schakelaars == 1 ||
              electroItem.props.aantal_schakelaars == null)
          ) {
            if (
              [
                "enkelpolig",
                "dubbelpolig",
                "driepolig",
                "dubbelaansteking",
                "wissel_enkel",
                "wissel_dubbel",
                "kruis_enkel",
                "dimschakelaar",
                "dimschakelaar wissel",
                "rolluikschakelaar",
              ].includes(electroItem.props.type_schakelaar)
            )
              return [this.rotate, false];
          }
        }
      }
    }

    // Zo-niet volgen we de oude code, schakelaars zullen hier mogelijk links/rechts gespiegeld worden
    let rotate = this.rotate;
    while (rotate < 0) rotate = rotate + 360;
    rotate = rotate % 360;

    let spiegel = false;

    if (rotate >= 90 && rotate < 270) {
      if (this.isEDSSymbolAndRotates360degrees()) spiegel = true;
      if (this.isEendraadschemaSymbool()) rotate = rotate + 180;
    }

    return [rotate, spiegel];
  };

  /**
   * Bereidt een elektrosymbool voor op weergave: unieke SVG-ID's en één kringkleur.
   * Niet-elektrische SVG's blijven onaangeroerd.
   */
  private getRenderedSVG(): string {
    if (!this.isEendraadschemaSymbool()) return this.svg;

    const svg = namespaceSituationPlanSvgIds(this.svg, `sitplan_${this.id}`);
    const color = this.getKringColor();
    return color == null ? svg : colorizeSituationPlanSvg(svg, color);
  }

  /**
   * getScaledSVG
   *
   * @param positioned boolean : indien true wordt de SVG getransformeerd naar de correcte positie en rotatie
   * @returns string : SVG content van het element dat onmmiddellijk in een innerHTML van de browser of een grotere SVG
   *                   om te printen kan worden geplaatst
   *
   * TODO: kan nog efficienter indien we een flag "updated" hebben in het element zodat we weten wanneer we alles moeten hertekenen
   */

  getScaledSVG(positioned: boolean = false): string {
    if (this.isEendraadschemaSymbool()) {
      let electroItem = globalThis.structure.getElectroItemById(
        this.electroItemId
      );
      if (electroItem != null) electroItem.updateSituationPlanElement(this);
    }

    // Bouwelementen worden steeds opnieuw gegenereerd zodat de SVG overeenkomt met de huidige afmetingen
    if (this.isBuildingElement()) this.syncBuildingShape();

    const renderedSvg = this.getRenderedSVG();
    let posinfo = "";
    let transform = "";

    if (positioned) {
      // Indien we de SVG willen positioneren en roteren, bvb voor gebruik in een print

      posinfo = `x="${this.posx - (this.sizex / 2) * this.scale}" y="${
        this.posy - (this.sizey / 2) * this.scale
      }"`;

      const [rotate, spiegel] = this.berekenAfbeeldingsRotatieEnSpiegeling();

      transform = `transform="rotate(${rotate} ${this.posx} ${this.posy})${
        spiegel ? ` scale(-1,1) translate(${-this.posx * 2} 0)` : ""
      }"`;

      return `<g ${transform}>
                    <svg ${posinfo} width="${
        this.sizex * this.scale
      }px" height="${this.sizey * this.scale}px" viewBox="0 0 ${this.sizex} ${
        this.sizey
      }">${renderedSvg}</svg>
                    </g>`;
    } else {
      // Indien we de SVG willen gebruiken in een innerHTML van een div element en dit element dan zelf positioneren en roteren

      return `<svg class="svg-icon" width="${
        this.sizex * this.scale
      }px" height="${this.sizey * this.scale}px" viewBox="0 0 ${this.sizex} ${
        this.sizey
      }">${renderedSvg}</svg>`;
    }
  }

  /**
   * Wijzigt de pagina van het element
   *
   * @param {number} page - Het nummer van de pagina
   */

  public changePage(page: number) {
    this.page = page;
  }

  /**
   * getSizeFromString
   *
   * Haal de grootte van het SVG element uit de SVG string
   */

  private getSizeFromString() {
    // Create a DOMParser to parse the SVG string
    const parser = new DOMParser();
    const svgDoc = parser.parseFromString(this.svg, "image/svg+xml");

    // Access the SVG element
    const svgElement = svgDoc.querySelector("svg");

    if (svgElement) {
      // Extract the height and width attributes
      this.sizey = parseInt(svgElement.getAttribute("height"));
      this.sizex = parseInt(svgElement.getAttribute("width"));
    } else {
      console.error("Invalid SVG string");
    }
  }

  /**
   * Scalet het selecteerde element naar het papier als dat nodig is
   *
   * @param {number} maxx - Maximale breedte van het canvas
   * @param {number} maxy - Maximale hoogte van het canvas
   */
  scaleSelectedBoxToPaperIfNeeded(
    maxx: number,
    maxy: number,
    defaultscale: number = 1
  ) {
    //get the width and hight of the sitplanelement
    const width = this.sizex;
    const height = this.sizey;
    //calculate the maximum allowed scaling for a canvas of 550x300
    const maxScale = Math.min(defaultscale, maxx / width, maxy / height);
    //scale the element to the maximum allowed scaling
    this.scale = Math.floor(maxScale * 10000) / 10000;
  }

  /**
   * Leest de inhoud van een situatieplanelement uit een image bestand
   * Enkel image bestanden ondersteund door de browser worden ondersteund
   *
   * @param event Event van het file input element gedefinieerd in index.html
   * @param callback Callback functie die wordt uitgevoerd na het inladen van de file
   */

  importFromFile(event: InputEvent, callback: () => void) {
    const input = event.target as HTMLInputElement;
    const file = input.files[0];

    if (file) {
      const reader = new FileReader();
      const fileName = file.name.toLowerCase();
      const mimeType = file.type;

      reader.onload = (e) => {
        const fileContent = e.target.result as string;
        const image = new Image();
        image.src = fileContent;
        image.onload = () => {
          this.sizex = image.width;
          this.sizey = image.height;
          this.svg = `<svg width="${image.width}" height="${image.height}"><image href="${fileContent}" width="${image.width}" height="${image.height}"/></svg>`;
          callback();
        };
        image.onerror = () => {
          dialogAlert("Fout", "Het formaat van deze file wordt niet ondersteund.");
        };
      };
      reader.readAsDataURL(file); // Read the file as a data URL
    } else {
      dialogAlert("Fout", "Geen bestand geselecteerd");
    }
  }

  /**
   * setVars
   *
   * @param object Object : object met de variabelen die moeten worden ingesteld
   */

  setVars(object: Object) {
    Object.assign(this, object);
  }

  /**
   * toJsonObject
   *
   * @returns Object : object met de variabelen van het element dat dadelijk kan worden omgezet naar een JSON string
   */

  toJsonObject() {
    const baseObject: any = {
      page: this.page,

      posx: this.posx,
      posy: this.posy,

      sizex: this.sizex,
      sizey: this.sizey,

      labelposx: this.labelposx,
      labelposy: this.labelposy,

      labelfontsize: this.labelfontsize,

      labelfree: this.labelfree,
      labeloffsetx: this.labeloffsetx,
      labeloffsety: this.labeloffsety,
      labelrotate: this.labelrotate,

      adrestype: this.adrestype,
      adres: this.adres,
      adreslocation: this.adreslocation,

      rotate: this.rotate,
      scale: this.scale,

      movable: this.movable,

      svg: this.isEendraadschemaSymbool() ? "" : this.svg,
      electroItemId: this.electroItemId,
    };

    // Add wall data if this is a wall
    if (this.isWall()) {
      baseObject.wall = this.wallElement.toJSON();
    }

    // Add window data if this is a window
    if (this.isWindow()) {
      baseObject.window = this.windowElement.toJSON();
    }

    // Add door data if this is a door
    if (this.isDoor()) {
      baseObject.door = this.doorElement.toJSON();
    }

    // Add freeform shape data if this is a freeform shape
    if (this.isFreeformShape()) {
      baseObject.freeformShape = this.freeformShapeElement.toJSON();
    }

    return baseObject;
  }

  /**
   * fromJsonObject
   *
   * @param json any : object met de variabelen van het element dat dadelijk kan worden omgezet naar een JSON string
   */

  fromJsonObject(json: any) {
    this.page = json.page;

    this.posx = json.posx;
    this.posy = json.posy;

    this.sizex = json.sizex;
    this.sizey = json.sizey;

    this.labelposx = json.labelposx != null ? json.labelposx : this.posx + 20;
    this.labelposy = json.labelposy != null ? json.labelposy : this.posy;

    this.labelfontsize = json.labelfontsize != null ? json.labelfontsize : 11;

    this.labelfree = json.labelfree === true;
    this.labeloffsetx = isFinite(json.labeloffsetx) ? Number(json.labeloffsetx) : 0;
    this.labeloffsety = isFinite(json.labeloffsety) ? Number(json.labeloffsety) : 0;
    this.labelrotate = isFinite(json.labelrotate) ? Number(json.labelrotate) : 0;

    this.adrestype = json.adrestype != null ? json.adrestype : "manueel";
    this.adres = json.adres;
    this.adreslocation =
      json.adreslocation != null ? json.adreslocation : "rechts";

    this.rotate = json.rotate != null ? json.rotate : 0;
    this.scale =
      json.scale != null ? json.scale : globalThis.SITPLANVIEW_DEFAULT_SCALE;

    this.svg = json.svg;
    this.electroItemId = json.electroItemId;

    // Load wall data if present
    if (json.wall != null) {
      this.wallElement = WallElement.fromJSON(json.wall);
      this.svg = this.wallElement.toSVG();
    }

    // Load window data if present
    if (json.window != null) {
      this.windowElement = WindowElement.fromJSON(json.window);
      this.svg = this.windowElement.toSVG();
    }

    // Load door data if present
    if (json.door != null) {
      this.doorElement = DoorElement.fromJSON(json.door);
      this.svg = this.doorElement.toSVG();
    }

    // Load freeform shape data if present
    if (json.freeformShape != null) {
      this.freeformShapeElement = FreeformShapeElement.fromJSON(
        json.freeformShape
      );
      this.svg = this.freeformShapeElement.toSVG();
    }

    // Bouwelementen werden vroeger met de standaard symboolschaal (0.7) getekend.
    // We zetten ze om naar ware grootte zodat ze er visueel identiek blijven uitzien.
    if (this.isBuildingElement()) {
      if (this.scale != null && this.scale !== 1 && isFinite(this.scale) && this.scale > 0) {
        this.sizex = this.sizex * this.scale;
        this.sizey = this.sizey * this.scale;
      }
      this.scale = 1;
      this.syncBuildingShape();
    }

    this.needsViewUpdate = true; // TODO: make this more efficient as it will always trigger redraws, even when not needed

    this.movable = json.movable != null ? json.movable : true;
  }
}
