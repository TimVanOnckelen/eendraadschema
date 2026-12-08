/**
 * Catalogus van alle elementtypes en hun eigenschappen, automatisch afgeleid uit de code.
 *
 * In plaats van een tweede, handmatig bijgehouden lijst van eigenschappen te onderhouden,
 * maken we van elk type een element aan in een losse Hierarchical_List en laten we het
 * bewerkingsformulier (toHTML) renderen. De helpers selectPropToHTML, stringPropToHTML en
 * checkboxPropToHTML worden daarbij onderschept, zodat we per eigenschap weten:
 *   - het soort veld (keuzelijst, tekst, vinkvak) en de toegelaten waarden;
 *   - het label dat de gebruiker in de editor ziet;
 *   - de standaardwaarde uit resetProps().
 * Velden die pas verschijnen bij een bepaalde keuze (bv. "Aantal buizen" bij een TL-lamp)
 * vinden we door de keuzelijsten en vinkvakken systematisch te doorlopen.
 */

import { Hierarchical_List } from '../Hierarchical_List';
import { Electro_Item } from '../List_Item/Electro_Item';

export type PropKind = 'select' | 'string' | 'checkbox' | 'value';

export interface PropInfo {
  name: string;
  kind: PropKind;
  label: string;
  /** Waarden uit keuzelijsten (enkel als het veld nooit als vrije tekst verscheen). */
  options: string[];
  /** Waarden die ooit in een keuzelijst stonden, ook als het veld elders vrije tekst is. */
  suggestions: string[];
  defaultValue: unknown;
  valueType: 'string' | 'boolean' | 'number' | 'any';
}

export interface TypeInfo {
  type: string;
  props: Map<string, PropInfo>;
  defaults: Record<string, unknown>;
  allowedChildTypes: string[];
}

/** Types die het eendraadschema toelaat zonder ouder (zelfde lijst als de editor gebruikt). */
export const ROOT_TYPES = ['', 'Aansluiting', 'Zekering/differentieel', 'Kring'];

/** Eigenschappen die door de basisklasse beheerd worden en op elk element mogen staan. */
const COMMON_PROPS: PropInfo[] = [
  {
    name: 'type', kind: 'select', label: 'Type', options: [], suggestions: [],
    defaultValue: '', valueType: 'string',
  },
  {
    name: 'nr', kind: 'string', label: 'Nr', options: [], suggestions: [],
    defaultValue: '', valueType: 'any',
  },
  {
    name: 'autonr', kind: 'select', label: 'Automatische nummering', options: ['auto', 'manueel'],
    suggestions: ['auto', 'manueel'], defaultValue: 'auto', valueType: 'string',
  },
  {
    name: 'autoKringNaam', kind: 'select', label: 'Automatische kringnaam', options: ['auto', 'manueel'],
    suggestions: ['auto', 'manueel'], defaultValue: 'auto', valueType: 'string',
  },
];

const MARK_START = '\u0001';
const MARK_END = '\u0002';
const MAX_RENDERS_PER_TYPE = 120;
const MAX_OVERRIDE_DEPTH = 2;

const cleanTypes = (types: string[]) => types.filter(t => t !== '---' && t !== '-');

const decodeLabel = (raw: string, fallback: string) => {
  const text = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(new RegExp(`${MARK_START}[^${MARK_END}]*${MARK_END}`, 'g'), ',');
  const lastPart = text.split(/[,|]/).pop() ?? '';
  const label = lastPart.replace(/[:\s]+$/, '').replace(/^[\s:]+/, '').trim();
  return label.length > 0 && label.length < 60 ? label : fallback;
};

const valueTypeOf = (value: unknown): PropInfo['valueType'] => {
  switch (typeof value) {
    case 'string': return 'string';
    case 'boolean': return 'boolean';
    case 'number': return 'number';
    default: return 'any';
  }
};

interface FieldHit { name: string; kind: PropKind; options?: string[] }

function renderFields(item: Electro_Item): { hits: FieldHit[]; html: string } {
  const hits: FieldHit[] = [];
  const anyItem = item as any;
  const marker = (name: string) => `${MARK_START}${name}${MARK_END}`;
  anyItem.selectPropToHTML = (name: string, options: string[]) => {
    hits.push({ name, kind: 'select', options: [...options].map(String) });
    return marker(name);
  };
  anyItem.stringPropToHTML = (name: string) => {
    hits.push({ name, kind: 'string' });
    return marker(name);
  };
  anyItem.checkboxPropToHTML = (name: string) => {
    hits.push({ name, kind: 'checkbox' });
    return marker(name);
  };
  let html = '';
  try {
    html = String(item.toHTML('edit') ?? '');
  } catch {
    // Sommige combinaties kunnen in de sandbox niet renderen; wat we al zagen telt wel.
  }
  return { hits, html };
}

function probeType(type: string): TypeInfo {
  const list = new Hierarchical_List();
  const parent = list.addItem('Kring') as Electro_Item;
  const item = list.addItem(type) as Electro_Item;
  item.parent = parent.id;
  item.indent = 1;

  const defaults: Record<string, unknown> = { ...item.props };
  const props = new Map<string, PropInfo>();
  const freeText = new Set<string>();
  const labels = new Map<string, string>();

  const queue: Array<Record<string, unknown>> = [{}];
  const seen = new Set<string>(['{}']);
  let renders = 0;

  while (queue.length > 0 && renders < MAX_RENDERS_PER_TYPE) {
    const overrides = queue.shift()!;
    item.resetProps();
    Object.assign(item.props, overrides);
    renders++;
    const { hits, html } = renderFields(item);

    // Labels: de tekst vlak voor elk veld in het formulier.
    let cursor = 0;
    for (const hit of hits) {
      const at = html.indexOf(`${MARK_START}${hit.name}${MARK_END}`, cursor);
      if (at < 0) continue;
      if (!labels.has(hit.name)) labels.set(hit.name, decodeLabel(html.slice(0, at), hit.name));
      cursor = at + 1;
    }

    for (const key of Object.keys(item.props)) {
      if (!props.has(key)) {
        props.set(key, {
          name: key, kind: 'value', label: key, options: [], suggestions: [],
          defaultValue: defaults[key], valueType: valueTypeOf(defaults[key] ?? item.props[key]),
        });
      }
    }

    for (const hit of hits) {
      const info = props.get(hit.name) ?? {
        name: hit.name, kind: hit.kind, label: hit.name, options: [], suggestions: [],
        defaultValue: defaults[hit.name], valueType: 'any' as const,
      };
      if (info.kind === 'value') info.kind = hit.kind;
      if (hit.kind === 'string') {
        freeText.add(hit.name);
        info.kind = 'string';
      }
      if (hit.kind === 'checkbox') info.valueType = 'boolean';
      if (hit.kind === 'select' && hit.options) {
        for (const option of hit.options) {
          if (option === '---' || option === '-' || /^-+$/.test(option)) continue;
          if (!info.suggestions.includes(option)) info.suggestions.push(option);
        }
        if (info.valueType === 'any') info.valueType = 'string';
      }
      if (hit.kind === 'string' && info.valueType === 'any' && info.defaultValue === undefined) {
        info.valueType = 'string';
      }
      props.set(hit.name, info);

      // Doorloop de keuzes om afhankelijke velden te ontdekken.
      if (hit.name === 'type' || hit.name === 'autonr') continue;
      if (Object.keys(overrides).length >= MAX_OVERRIDE_DEPTH) continue;
      const candidates: unknown[] =
        hit.kind === 'select' ? info.suggestions : hit.kind === 'checkbox' ? [true, false] : [];
      for (const value of candidates) {
        const next = { ...overrides, [hit.name]: value };
        const key = JSON.stringify(next);
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push(next);
      }
    }
  }

  // Ook eigenschappen die enkel tijdens het tekenen gezet worden, meenemen.
  try {
    item.resetProps();
    item.toSVG(false, false);
    for (const key of Object.keys(item.props)) {
      if (!props.has(key)) {
        props.set(key, {
          name: key, kind: 'value', label: key, options: [], suggestions: [],
          defaultValue: defaults[key], valueType: valueTypeOf(item.props[key]),
        });
      }
    }
  } catch {
    // Tekenen zonder volledige context kan mislukken; niet erg voor de catalogus.
  }

  for (const common of COMMON_PROPS) {
    const existing = props.get(common.name);
    props.set(common.name, {
      ...common,
      ...(existing ?? {}),
      label: existing && existing.label !== common.name ? existing.label : common.label,
      options: common.options.length ? common.options : existing?.options ?? [],
      suggestions: common.suggestions.length ? common.suggestions : existing?.suggestions ?? [],
      kind: common.name === 'nr' ? 'string' : common.kind,
      valueType: common.valueType,
      defaultValue: defaults[common.name] ?? common.defaultValue,
    });
  }

  for (const info of props.values()) {
    info.label = labels.get(info.name) ?? (info.label || info.name);
    if (info.kind === 'select' && !freeText.has(info.name)) info.options = [...info.suggestions];
    if (info.defaultValue === undefined) info.defaultValue = defaults[info.name];
  }

  let allowedChildTypes: string[] = [];
  try {
    item.resetProps();
    allowedChildTypes = cleanTypes(item.allowedChilds());
  } catch {
    allowedChildTypes = [];
  }

  return { type, props, defaults, allowedChildTypes };
}

let cache: Map<string, TypeInfo> | null = null;

/**
 * Geeft alle elementtypes met hun eigenschappen. Het resultaat wordt gecachet:
 * de catalogus hangt enkel af van de code, niet van het geopende schema.
 */
export function getTypeCatalog(): Map<string, TypeInfo> {
  if (cache) return cache;
  const catalog = new Map<string, TypeInfo>();
  const pending = cleanTypes(ROOT_TYPES).filter(t => t !== '');
  while (pending.length > 0) {
    const type = pending.shift()!;
    if (catalog.has(type)) continue;
    const info = probeType(type);
    catalog.set(type, info);
    for (const child of info.allowedChildTypes) {
      if (child !== '' && !catalog.has(child) && !pending.includes(child)) pending.push(child);
    }
  }
  cache = catalog;
  return catalog;
}
