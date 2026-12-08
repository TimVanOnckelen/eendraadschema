/**
 * Materiaallijst
 *
 * Telt het materiaal dat in het eendraadschema getekend is: beveiligingen,
 * kabels, contactdozen, schakelaars, lichtpunten, toestellen, ...
 *
 * De automatisch berekende aantallen kunnen door de gebruiker overschreven
 * worden. Die aanpassingen (en eventuele extra regels en prijzen) worden in
 * `structure.properties.materiaallijst` bewaard zodat ze mee opgeslagen worden
 * in het EDS/JSON-bestand.
 */

import type { Hierarchical_List } from "../Hierarchical_List";
import type { Electro_Item } from "../List_Item/Electro_Item";

export type MaterialCategory =
  | "Verdeelborden en beveiligingen"
  | "Kabels en leidingen"
  | "Contactdozen"
  | "Schakelaars en bediening"
  | "Verlichting"
  | "Domotica"
  | "Toestellen en verbruikers"
  | "Installatiemateriaal"
  | "Extra";

export const CATEGORY_ORDER: MaterialCategory[] = [
  "Verdeelborden en beveiligingen",
  "Kabels en leidingen",
  "Contactdozen",
  "Schakelaars en bediening",
  "Verlichting",
  "Domotica",
  "Toestellen en verbruikers",
  "Installatiemateriaal",
  "Extra",
];

/** Een regel zoals automatisch berekend uit het schema. */
export interface ComputedMaterialRow {
  key: string;
  category: MaterialCategory;
  description: string;
  /** Automatisch geteld aantal (voor kabels: aantal kringen/leidingen). */
  count: number;
  unit: string;
  /** Extra uitleg, bv. in welke kringen het materiaal voorkomt. */
  details: string;
}

/** Een regel zoals getoond, na toepassing van de aanpassingen van de gebruiker. */
export interface MaterialRow extends ComputedMaterialRow {
  quantity: number | null;
  quantityOverridden: boolean;
  price: number | null;
  note: string;
  isExtra: boolean;
}

export interface MaterialRowOverride {
  quantity?: number | null;
  price?: number | null;
  note?: string;
}

export interface MaterialExtraRow {
  id: string;
  category: MaterialCategory;
  description: string;
  quantity: number | null;
  unit: string;
  price: number | null;
  note: string;
}

export interface MaterialListSettings {
  overrides: { [key: string]: MaterialRowOverride };
  extra: MaterialExtraRow[];
  showPrices: boolean;
}

export function emptyMaterialListSettings(): MaterialListSettings {
  return { overrides: {}, extra: [], showPrices: false };
}

/** Normaliseert (eventueel onvolledige of oude) instellingen uit een bestand. */
export function normalizeMaterialListSettings(raw: any): MaterialListSettings {
  const settings = emptyMaterialListSettings();
  if (raw == null || typeof raw !== "object") return settings;
  if (raw.overrides && typeof raw.overrides === "object") {
    for (const key of Object.keys(raw.overrides)) {
      const o = raw.overrides[key];
      if (o && typeof o === "object") settings.overrides[key] = { ...o };
    }
  }
  if (Array.isArray(raw.extra)) {
    settings.extra = raw.extra
      .filter((r: any) => r && typeof r === "object")
      .map((r: any, i: number) => ({
        id: String(r.id ?? `extra-${i}`),
        category: CATEGORY_ORDER.includes(r.category) ? r.category : "Extra",
        description: String(r.description ?? ""),
        quantity: toNumberOrNull(r.quantity),
        unit: String(r.unit ?? "st"),
        price: toNumberOrNull(r.price),
        note: String(r.note ?? ""),
      }));
  }
  settings.showPrices = raw.showPrices === true;
  return settings;
}

export function toNumberOrNull(value: any): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : parseFloat(String(value).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// Tellen
// ---------------------------------------------------------------------------

/** Types die geen fysiek materiaal voorstellen. */
const NON_MATERIAL_TYPES = new Set([
  "",
  "Container",
  "Vrije tekst",
  "Vrije ruimte",
  "Verlenging",
  "Splitsing",
  "Meerdere verbruikers",
  "Domotica gestuurde verbruiker",
  "Aansluitpunt",
]);

const SCHAKELAAR_NAMEN: { [key: string]: string } = {
  enkelpolig: "Schakelaar enkelpolig",
  dubbelpolig: "Schakelaar dubbelpolig",
  driepolig: "Schakelaar driepolig",
  dubbelaansteking: "Schakelaar dubbele aansteking (serieschakelaar)",
  wissel_enkel: "Wisselschakelaar",
  wissel_dubbel: "Dubbele wisselschakelaar",
  kruis_enkel: "Kruisschakelaar",
  dubbel: "Dubbele schakelaar",
  contact: "Contactor",
  dimschakelaar: "Dimschakelaar",
  "dimschakelaar wissel": "Dimschakelaar wissel",
  bewegingsschakelaar: "Bewegingsschakelaar",
  schemerschakelaar: "Schemerschakelaar",
  teleruptor: "Teleruptor",
  relais: "Relais",
  dimmer: "Dimmer",
  tijdschakelaar: "Tijdschakelaar",
  minuterie: "Minuterie",
  thermostaat: "Thermostaat",
  rolluikschakelaar: "Rolluikschakelaar",
  magneetcontact: "Magneetcontact",
  stopschakelaar: "Stopschakelaar",
};

function num(value: any, fallback = 1): number {
  const n = parseInt(String(value ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

function joinParts(parts: Array<string | false | null | undefined>): string {
  return parts.filter((p) => p != null && p !== false && String(p).trim() !== "").join(", ");
}

function polenLabel(polen: any): string {
  const p = String(polen ?? "").trim();
  if (p === "" || p === "-") return "";
  return `${p}P`;
}

/** Kring-/elementidentificatie voor in de detailkolom. */
function locationLabel(item: Electro_Item): string {
  let cur: Electro_Item | null = item;
  let guard = 0;
  while (cur != null && guard++ < 100) {
    const type = cur.getType();
    if (type === "Kring") {
      const naam = String(cur.props.naam ?? "").trim();
      if (naam !== "" && naam !== "---") return `kring ${naam}`;
    }
    if (type === "Bord") {
      const naam = String(cur.props.naam ?? "").trim();
      if (naam !== "") return `bord ${naam}`;
    }
    cur = cur.parent ? (cur.getParent() as Electro_Item) : null;
  }
  return "";
}

/** Beschrijving van een beveiliging (automaat, differentieel, ...). */
function protectionRow(props: any): { key: string; description: string; category: MaterialCategory } | null {
  const bescherming = String(props.bescherming ?? "geen");
  const polen = polenLabel(props.aantal_polen);
  const amp = String(props.amperage ?? "").trim();
  const ampLabel = amp !== "" ? `${amp}A` : "";
  const curve = String(props.curve_automaat ?? "").trim();
  const typeDiff = String(props.type_differentieel ?? "").trim();
  const delta = String(props.differentieel_delta_amperage ?? "").trim();
  const ks = String(props.kortsluitvermogen ?? "").trim();
  const selectief = props.differentieel_is_selectief ? "selectief" : "";

  let description = "";
  switch (bescherming) {
    case "automatisch":
      description = joinParts([
        "Automaat",
        joinParts([polen, ampLabel, curve !== "" ? `curve ${curve}` : ""]).replace(/, /g, " "),
        ks !== "" ? `${ks} kA` : "",
      ]);
      break;
    case "differentieel":
      description = joinParts([
        "Differentieelschakelaar",
        joinParts([polen, ampLabel]).replace(/, /g, " "),
        delta !== "" ? `${delta} mA` : "",
        typeDiff !== "" ? `type ${typeDiff}` : "",
        selectief,
        ks !== "" ? `${ks} kA` : "",
      ]);
      break;
    case "differentieelautomaat":
      description = joinParts([
        "Differentieelautomaat",
        joinParts([polen, ampLabel, curve !== "" ? `curve ${curve}` : ""]).replace(/, /g, " "),
        delta !== "" ? `${delta} mA` : "",
        typeDiff !== "" ? `type ${typeDiff}` : "",
        selectief,
        ks !== "" ? `${ks} kA` : "",
      ]);
      break;
    case "smelt":
      description = joinParts(["Smeltzekering", joinParts([polen, ampLabel]).replace(/, /g, " ")]);
      break;
    case "zekeringscheider":
      description = joinParts(["Zekeringscheider", joinParts([polen, ampLabel]).replace(/, /g, " ")]);
      break;
    case "contact":
      description = joinParts([
        "Contactor",
        joinParts([polen, ampLabel]).replace(/, /g, " "),
        props.normaalGesloten ? "normaal gesloten" : "",
        props.sturing === "spoel" ? "met spoel" : "",
      ]);
      break;
    case "relais":
      description = "Relais";
      break;
    case "schemer":
      description = joinParts(["Schemerschakelaar", joinParts([polen, ampLabel]).replace(/, /g, " ")]);
      break;
    case "overspanningsbeveiliging":
      description = joinParts(["Overspanningsbeveiliging", polen]);
      break;
    default:
      return null;
  }

  return {
    key: `bev|${description.toLowerCase()}`,
    description,
    category: "Verdeelborden en beveiligingen",
  };
}

function contactdoosDescription(props: any): string {
  const parts: string[] = [];
  if (props.is_meerfasig) {
    const fasen = String(props.aantal_fases_indien_meerfasig ?? "3");
    parts.push(`Contactdoos meerfasig ${fasen}F${props.heeft_nul_indien_meerfasig ? "+N" : ""}`);
  } else {
    parts.push("Contactdoos");
  }
  parts.push(props.is_geaard ? "geaard" : "niet geaard");
  if (props.is_kinderveilig) parts.push("kinderveilig");
  if (props.is_halfwaterdicht) parts.push("halfwaterdicht");
  if (props.heeft_ingebouwde_schakelaar) parts.push("met ingebouwde schakelaar");
  if (props.in_verdeelbord) parts.push("modulair (in verdeelbord)");
  return parts.join(", ");
}

function schakelaarDescription(props: any): string {
  const type = String(props.type_schakelaar ?? "enkelpolig");
  const parts: string[] = [SCHAKELAAR_NAMEN[type] ?? `Schakelaar ${type}`];
  if (props.is_halfwaterdicht) parts.push("halfwaterdicht");
  if (props.heeft_verklikkerlampje) parts.push("met verklikkerlampje");
  if (props.heeft_signalisatielampje) parts.push("met signalisatielampje");
  if (props.is_trekschakelaar) parts.push("trekschakelaar");
  if (props.normaalGesloten) parts.push("normaal gesloten");
  if (props.sturing === "spoel") parts.push("met spoel");
  return parts.join(", ");
}

function schakelaarCount(props: any): number {
  const type = String(props.type_schakelaar ?? "enkelpolig");
  if (type === "enkelpolig" || type === "dubbelpolig" || type === "magneetcontact") {
    return Math.max(num(props.aantal_schakelaars, 1), 0);
  }
  return 1;
}

function lichtpuntDescription(props: any): string {
  const typeLamp = String(props.type_lamp ?? "standaard");
  const parts: string[] = [];
  switch (typeLamp) {
    case "TL":
      parts.push(`TL-armatuur ${num(props.aantal_buizen_indien_TL, 1)} buis/buizen`);
      break;
    case "spot":
      parts.push("Spot");
      break;
    case "led":
      parts.push("LED-armatuur");
      break;
    default:
      parts.push("Lichtpunt");
  }
  if (props.is_wandlamp) parts.push("wandlamp");
  if (props.is_halfwaterdicht) parts.push("halfwaterdicht");
  if (props.heeft_ingebouwde_schakelaar) parts.push("met ingebouwde schakelaar");
  const nood = String(props.type_noodverlichting ?? "Geen");
  if (nood !== "Geen" && nood !== "") parts.push(`noodverlichting ${nood.toLowerCase()}`);
  return parts.join(", ");
}

function genericDescription(item: Electro_Item): string {
  const props = item.props;
  const type = item.getType();
  switch (type) {
    case "Verbruiker": {
      const tekst = String(props.tekst ?? "").replace(/<[^>]*>/g, "").trim();
      return tekst !== "" ? `Verbruiker: ${tekst}` : "Verbruiker";
    }
    case "Zeldzame symbolen": {
      const s = String(props.symbool ?? "").trim();
      return s !== "" ? s.charAt(0).toUpperCase() + s.slice(1) : "Zeldzaam symbool";
    }
    case "Domotica":
    case "Domotica module (verticaal)": {
      const tekst = String(props.tekst ?? "").replace(/<[^>]*>/g, "").trim();
      return tekst !== "" && tekst !== "Domotica" ? `${type}: ${tekst}` : type;
    }
    default:
      return type;
  }
}

function genericCategory(type: string): MaterialCategory {
  switch (type) {
    case "Bord":
    case "Elektriciteitsmeter":
    case "Overspanningsbeveiliging":
    case "Aardingsonderbreker":
      return "Verdeelborden en beveiligingen";
    case "Domotica":
    case "Domotica module (verticaal)":
      return "Domotica";
    case "Drukknop":
    case "Bel":
      return "Schakelaars en bediening";
    case "Aftakdoos":
      return "Installatiemateriaal";
    default:
      return "Toestellen en verbruikers";
  }
}

class Collector {
  rows = new Map<string, ComputedMaterialRow & { locations: Set<string> }>();

  add(
    key: string,
    category: MaterialCategory,
    description: string,
    count: number,
    unit: string,
    location: string
  ) {
    if (count <= 0) return;
    let row = this.rows.get(key);
    if (!row) {
      row = { key, category, description, count: 0, unit, details: "", locations: new Set() };
      this.rows.set(key, row);
    }
    row.count += count;
    if (location) row.locations.add(location);
  }

  result(): ComputedMaterialRow[] {
    const out: ComputedMaterialRow[] = [];
    for (const row of this.rows.values()) {
      const { locations, ...rest } = row;
      const locs = Array.from(locations);
      let details = rest.details;
      if (locs.length > 0) {
        const shown = locs.slice(0, 8).join(", ");
        details = joinParts([details, locs.length > 8 ? `${shown}, …` : shown]);
      }
      out.push({ ...rest, details });
    }
    out.sort((a, b) => {
      const c = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
      if (c !== 0) return c;
      return a.description.localeCompare(b.description, "nl", { numeric: true });
    });
    return out;
  }
}

function addCable(c: Collector, typeKabel: any, inBuis: boolean, location: string) {
  const kabel = String(typeKabel ?? "").replace(/<[^>]*>/g, "").trim();
  if (kabel === "") return;
  c.add(
    `kabel|${kabel.toLowerCase()}`,
    "Kabels en leidingen",
    `Kabel ${kabel}`,
    1,
    "m",
    location
  );
  if (inBuis) {
    c.add("buis|kabelbuis", "Installatiemateriaal", "Kabelbuis / flexibele buis", 1, "m", location);
  }
}

/** Berekent de materiaallijst uit de actieve elementen van het schema. */
export function computeMaterialRows(structure: Hierarchical_List | null | undefined): ComputedMaterialRow[] {
  const c = new Collector();
  if (!structure) return [];

  for (let i = 0; i < structure.data.length; i++) {
    if (!structure.active[i]) continue;
    const item = structure.data[i] as Electro_Item;
    if (!item || !item.props) continue;
    const type = item.getType?.() ?? item.props.type;
    if (type == null || NON_MATERIAL_TYPES.has(type)) continue;

    const props = item.props;
    const loc = locationLabel(item);

    switch (type) {
      case "Kring": {
        const naam = String(props.naam ?? "").trim();
        const kringLoc = naam !== "" && naam !== "---" ? `kring ${naam}` : loc;
        const prot = protectionRow(props);
        if (prot) c.add(prot.key, prot.category, prot.description, 1, "st", kringLoc);
        if (props.kabel_is_aanwezig) addCable(c, props.type_kabel, !!props.kabel_is_in_buis, kringLoc);
        break;
      }
      case "Zekering/differentieel": {
        const prot = protectionRow(props);
        if (prot) c.add(prot.key, prot.category, prot.description, 1, "st", loc);
        break;
      }
      case "Aansluiting": {
        const prot = protectionRow(props);
        if (prot) c.add(prot.key, prot.category, prot.description, 1, "st", "aansluiting");
        addCable(c, props.type_kabel_voor_teller, false, "aansluiting (voor teller)");
        addCable(c, props.type_kabel_na_teller, false, "aansluiting (na teller)");
        break;
      }
      case "Leiding":
        addCable(c, props.type_kabel, !!props.kabel_is_in_buis, loc);
        break;
      case "Bord": {
        const naam = String(props.naam ?? "").trim();
        c.add(
          `bord|${props.is_geaard ? "geaard" : "ongeaard"}`,
          "Verdeelborden en beveiligingen",
          props.is_geaard ? "Verdeelbord (met aardingsrail)" : "Verdeelbord / onderverdeling",
          1,
          "st",
          naam !== "" ? `bord ${naam}` : ""
        );
        break;
      }
      case "Contactdoos": {
        const desc = contactdoosDescription(props);
        c.add(`cd|${desc.toLowerCase()}`, "Contactdozen", desc, Math.max(num(props.aantal, 1), 0), "st", loc);
        break;
      }
      case "Schakelaars": {
        const desc = schakelaarDescription(props);
        c.add(`sch|${desc.toLowerCase()}`, "Schakelaars en bediening", desc, schakelaarCount(props), "st", loc);
        break;
      }
      case "Lichtcircuit": {
        const desc = schakelaarDescription(props);
        c.add(`sch|${desc.toLowerCase()}`, "Schakelaars en bediening", desc, schakelaarCount(props), "st", loc);
        const aantalLp = num(props.aantal_lichtpunten, 1);
        if (aantalLp > 0) {
          const lp = props.is_halfwaterdicht ? "Lichtpunt, halfwaterdicht" : "Lichtpunt";
          c.add(`lp|${lp.toLowerCase()}`, "Verlichting", lp, aantalLp, "st", loc);
        }
        break;
      }
      case "Lichtpunt": {
        const desc = lichtpuntDescription(props);
        c.add(`lp|${desc.toLowerCase()}`, "Verlichting", desc, Math.max(num(props.aantal, 1), 0), "st", loc);
        break;
      }
      default: {
        const desc = genericDescription(item);
        const count = props.aantal !== undefined ? Math.max(num(props.aantal, 1), 0) : 1;
        c.add(`gen|${desc.toLowerCase()}`, genericCategory(type), desc, count, "st", loc);
      }
    }
  }

  return c.result();
}

/** Combineert de berekende regels met de aanpassingen en extra regels van de gebruiker. */
export function buildMaterialRows(
  computed: ComputedMaterialRow[],
  settings: MaterialListSettings
): MaterialRow[] {
  const rows: MaterialRow[] = computed.map((row) => {
    const o = settings.overrides[row.key] ?? {};
    const isCable = row.unit === "m";
    const overridden = o.quantity !== undefined && o.quantity !== null;
    // Voor kabels kennen we de lengte niet: zonder ingave blijft de hoeveelheid leeg.
    const quantity = overridden ? (o.quantity as number) : isCable ? null : row.count;
    return {
      ...row,
      quantity,
      quantityOverridden: overridden,
      price: o.price ?? null,
      note: o.note ?? "",
      isExtra: false,
    };
  });

  for (const extra of settings.extra) {
    rows.push({
      key: `extra|${extra.id}`,
      category: extra.category,
      description: extra.description,
      count: 0,
      unit: extra.unit,
      details: "",
      quantity: extra.quantity,
      quantityOverridden: true,
      price: extra.price,
      note: extra.note,
      isExtra: true,
    });
  }

  return rows;
}

export function rowTotal(row: MaterialRow): number | null {
  if (row.quantity == null || row.price == null) return null;
  return row.quantity * row.price;
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

function csvCell(value: string): string {
  if (/[";\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function formatNumberNl(n: number | null, decimals?: number): string {
  if (n == null) return "";
  const s = decimals != null ? n.toFixed(decimals) : String(Math.round(n * 1000) / 1000);
  return s.replace(".", ",");
}

/** CSV met puntkomma als scheidingsteken (opent correct in Excel met Belgische/Nederlandse instellingen). */
export function materialRowsToCsv(rows: MaterialRow[], showPrices: boolean): string {
  const header = ["Categorie", "Omschrijving", "Aantal", "Eenheid", "Geteld in schema", "Details", "Opmerking"];
  if (showPrices) header.push("Eenheidsprijs (EUR)", "Totaal (EUR)");
  const lines = [header.map(csvCell).join(";")];
  for (const row of rows) {
    const cells = [
      row.category,
      row.description,
      formatNumberNl(row.quantity),
      row.unit,
      row.isExtra ? "" : row.unit === "m" ? `${row.count} kring(en)/leiding(en)` : String(row.count),
      row.details,
      row.note,
    ];
    if (showPrices) cells.push(formatNumberNl(row.price, 2), formatNumberNl(rowTotal(row), 2));
    lines.push(cells.map(csvCell).join(";"));
  }
  if (showPrices) {
    const total = rows.reduce((sum, r) => sum + (rowTotal(r) ?? 0), 0);
    const totalCells = ["", "Totaal", "", "", "", "", "", "", formatNumberNl(total, 2)];
    lines.push(totalCells.map(csvCell).join(";"));
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}
