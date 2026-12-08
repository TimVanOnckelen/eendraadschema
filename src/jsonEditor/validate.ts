/**
 * Controles op de JSON van een eendraadschema, bovenop het JSON-schema:
 *  - structuurregels (ids, ouders, lussen, toegelaten kindtypes, ...);
 *  - elektrische regels (gedeeld met de MCP-tools);
 *  - een "droge" laadtest via de echte importcode.
 *
 * Fouten (severity 'error') blokkeren het live toepassen; waarschuwingen en info niet.
 */

import { parse, ParseError, printParseErrorCode } from 'jsonc-parser';
import { json_to_structure } from '../importExport/importExport';
import { Hierarchical_List } from '../Hierarchical_List';
import { collectSchemaIssues } from '../mcp/schemaTools';
import { getTypeCatalog, ROOT_TYPES } from './typeCatalog';

export type Severity = 'error' | 'warning' | 'info';
export type JsonPath = Array<string | number>;

export interface Issue {
  severity: Severity;
  message: string;
  path: JsonPath;
  /** Enkel voor syntaxfouten: positie in de tekst. */
  offset?: number;
  length?: number;
  source: 'syntax' | 'structuur' | 'elektrisch' | 'laden';
}

export interface ValidationResult {
  issues: Issue[];
  /** Genormaliseerde JSON (length/id/active/curid gesynchroniseerd), enkel als er geen fouten zijn. */
  normalizedText: string | null;
  /** Overzicht van de elementen in de tekst, voor hints en autocomplete. */
  elements: ElementSummary[];
}

export interface ElementSummary {
  id: number;
  index: number;
  parent: number;
  type: string;
  label: string;
}

const isObject = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function describeElement(props: Record<string, any> | undefined): string {
  if (!props) return '';
  const type = props.type || '(geen type)';
  const name = props.naam ? ` ${props.naam}` : '';
  const address = props.adres ? ` – ${props.adres}` : '';
  return `${type}${name}${address}`.trim();
}

export function summarizeElements(root: unknown): ElementSummary[] {
  if (!isObject(root) || !Array.isArray(root.data)) return [];
  const out: ElementSummary[] = [];
  root.data.forEach((item: any, index: number) => {
    if (!isObject(item) || typeof item.id !== 'number') return;
    out.push({
      id: item.id,
      index,
      parent: typeof item.parent === 'number' ? item.parent : 0,
      type: isObject(item.props) ? String(item.props.type ?? '') : '',
      label: describeElement(isObject(item.props) ? item.props : undefined),
    });
  });
  return out;
}

export function validateJsonText(text: string): ValidationResult {
  const issues: Issue[] = [];
  const parseErrors: ParseError[] = [];
  const root = parse(text, parseErrors, { allowTrailingComma: false, disallowComments: true });

  if (parseErrors.length > 0) {
    for (const err of parseErrors) {
      issues.push({
        severity: 'error', source: 'syntax', path: [], offset: err.offset, length: err.length,
        message: `Ongeldige JSON: ${printParseErrorCode(err.error)}`,
      });
    }
    return { issues, normalizedText: null, elements: summarizeElements(root) };
  }

  const elements = summarizeElements(root);
  const err = (path: JsonPath, message: string, source: Issue['source'] = 'structuur') =>
    issues.push({ severity: 'error', path, message, source });
  const warn = (path: JsonPath, message: string, source: Issue['source'] = 'structuur') =>
    issues.push({ severity: 'warning', path, message, source });
  const info = (path: JsonPath, message: string, source: Issue['source'] = 'structuur') =>
    issues.push({ severity: 'info', path, message, source });

  if (!isObject(root)) {
    err([], 'Het schema moet een JSON-object zijn.');
    return { issues, normalizedText: null, elements };
  }
  if (!Array.isArray(root.data)) {
    err(['data'], '`data` ontbreekt of is geen lijst.');
    return { issues, normalizedText: null, elements };
  }

  const data: any[] = root.data;
  const catalog = getTypeCatalog();
  const idToIndex = new Map<number, number>();

  // --- Elementen afzonderlijk -------------------------------------------------
  data.forEach((item, i) => {
    if (!isObject(item)) {
      err(['data', i], `Element ${i} is geen object.`);
      return;
    }
    if (typeof item.id !== 'number' || !Number.isInteger(item.id) || item.id < 1) {
      err(['data', i, 'id'], '`id` moet een positief geheel getal zijn.');
    } else if (idToIndex.has(item.id)) {
      err(['data', i, 'id'], `Id ${item.id} komt dubbel voor (ook bij data[${idToIndex.get(item.id)}]).`);
    } else {
      idToIndex.set(item.id, i);
    }
    if (typeof item.parent !== 'number' || !Number.isInteger(item.parent) || item.parent < 0) {
      err(['data', i, 'parent'], '`parent` moet 0 of het id van een ander element zijn.');
    }
    if (!isObject(item.props)) {
      err(['data', i, 'props'], '`props` ontbreekt of is geen object.');
    } else if (typeof item.props.type !== 'string') {
      err(['data', i, 'props'], '`props.type` ontbreekt.');
    } else if (item.props.type !== '' && !catalog.has(item.props.type)) {
      err(['data', i, 'props', 'type'], `Onbekend type "${item.props.type}".`);
    } else if (catalog.has(item.props.type)) {
      const typeInfo = catalog.get(item.props.type)!;
      for (const [key, value] of Object.entries(item.props)) {
        const propInfo = typeInfo.props.get(key);
        if (!propInfo) {
          info(['data', i, 'props', key], `Eigenschap \`${key}\` wordt niet gebruikt door ${typeInfo.type} (Ctrl+. om op te schonen).`);
        } else if (propInfo.options.length && (typeof value === 'string' || typeof value === 'number')
          && !propInfo.options.includes(String(value))) {
          info(['data', i, 'props', key], `"${value}" staat niet in de keuzelijst van ${propInfo.label}: ${propInfo.options.join(', ')}.`);
        }
      }
    }
  });

  if (issues.some(i => i.severity === 'error')) {
    return { issues, normalizedText: null, elements };
  }

  // --- Parallelle lijsten ------------------------------------------------------
  const active: unknown[] = Array.isArray(root.active) ? root.active : [];
  if (!Array.isArray(root.active)) {
    info(['active'], '`active` ontbreekt; alle elementen worden als actief beschouwd.');
  } else if (active.length !== data.length) {
    info(['active'], `\`active\` heeft ${active.length} waarden maar er zijn ${data.length} elementen; wordt automatisch aangevuld.`);
  }
  if (Array.isArray(root.id)) {
    const mismatch = root.id.length !== data.length || data.some((d, i) => root.id[i] !== d.id);
    if (mismatch) info(['id'], '`id` komt niet overeen met `data[].id`; wordt automatisch gesynchroniseerd.');
  }
  if (root.length !== data.length) {
    info(['length'], `\`length\` (${root.length}) wordt automatisch ${data.length}.`);
  }
  const isActive = (i: number) => active[i] !== false;

  // --- Ouders en lussen --------------------------------------------------------
  const maxId = data.reduce((m, d) => Math.max(m, d.id), 0);
  data.forEach((item, i) => {
    if (!isActive(i)) {
      info(['data', i], `Element ${item.id} is inactief (\`active[${i}] = false\`) en wordt bij het laden verwijderd.`);
      return;
    }
    if (item.parent === item.id) {
      err(['data', i, 'parent'], 'Een element kan niet zijn eigen ouder zijn.');
      return;
    }
    if (item.parent !== 0) {
      const parentIndex = idToIndex.get(item.parent);
      if (parentIndex === undefined) {
        err(['data', i, 'parent'], `Ouder ${item.parent} bestaat niet. Het element zou bij het laden verdwijnen.`);
        return;
      }
      if (!isActive(parentIndex)) {
        err(['data', i, 'parent'], `Ouder ${item.parent} is inactief. Het element zou bij het laden verdwijnen.`);
        return;
      }
    }
    // Lus-detectie: volg de ouders tot 0.
    const visited = new Set<number>([item.id]);
    let current = item.parent;
    while (current !== 0) {
      if (visited.has(current)) {
        err(['data', i, 'parent'], `Lus in de ouders: element ${item.id} is (onrechtstreeks) zijn eigen voorouder.`);
        break;
      }
      visited.add(current);
      const idx = idToIndex.get(current);
      if (idx === undefined) break;
      current = data[idx].parent;
    }
  });

  if (typeof root.curid !== 'number' || root.curid <= maxId) {
    info(['curid'], `\`curid\` wordt automatisch ${maxId + 1} (hoger dan het grootste id).`);
  }

  // --- Toegelaten kindtypes en aantal kinderen -------------------------------
  const childCount = new Map<number, number>();
  data.forEach((item, i) => {
    if (!isActive(i)) return;
    const type: string = item.props.type;
    if (item.parent === 0) {
      if (!ROOT_TYPES.includes(type)) {
        warn(['data', i, 'props', 'type'], `"${type}" mag normaal niet zonder ouder staan. Toegelaten: ${ROOT_TYPES.filter(Boolean).join(', ')}.`);
      }
      return;
    }
    childCount.set(item.parent, (childCount.get(item.parent) ?? 0) + 1);
    const parent = data[idToIndex.get(item.parent)!];
    const parentInfo = catalog.get(parent?.props?.type);
    if (parentInfo && type !== '' && !parentInfo.allowedChildTypes.includes(type)) {
      warn(['data', i, 'props', 'type'], `"${type}" is geen toegelaten kind van ${parent.props.type} (id ${parent.id}).`);
    }
  });

  if (root.sitplanjson && Array.isArray(root.sitplanjson.elements)) {
    root.sitplanjson.elements.forEach((el: any, i: number) => {
      if (isObject(el) && typeof el.electroItemId === 'number' && !idToIndex.has(el.electroItemId)) {
        warn(['sitplanjson', 'elements', i, 'electroItemId'], `Situatieschema verwijst naar element ${el.electroItemId}, dat niet bestaat.`);
      }
    });
  }

  if (issues.some(i => i.severity === 'error')) {
    return { issues, normalizedText: null, elements };
  }

  // --- Normaliseren ------------------------------------------------------------
  const normalized = {
    ...root,
    length: data.length,
    id: data.map(d => d.id),
    active: data.map((_, i) => isActive(i)),
    curid: Math.max(typeof root.curid === 'number' ? root.curid : 0, maxId + 1),
  };
  const normalizedText = JSON.stringify(normalized);

  // --- Droge laadtest + elektrische regels -------------------------------------
  let structure: Hierarchical_List;
  try {
    structure = json_to_structure(normalizedText, null, 0);
  } catch (e) {
    err([], `Het schema kan niet geladen worden: ${e instanceof Error ? e.message : String(e)}`, 'laden');
    return { issues, normalizedText: null, elements };
  }

  // Vergelijk aantal elementen na het laden (reSort laat wezen vallen).
  const expected = data.filter((_, i) => isActive(i)).length;
  const loaded = structure.active.filter(Boolean).length;
  if (loaded < expected) {
    err([], `Na het laden blijven ${loaded} van de ${expected} actieve elementen over.`, 'laden');
    return { issues, normalizedText: null, elements };
  }

  for (const item of structure.data) {
    const max = (item as any).getMaxNumChilds?.();
    const count = childCount.get(item.id) ?? 0;
    if (typeof max === 'number' && count > max) {
      const i = idToIndex.get(item.id)!;
      warn(['data', i], `${describeElement(item.props)} heeft ${count} kinderen; maximaal ${max} toegelaten.`);
    }
  }

  try {
    for (const issue of collectSchemaIssues(structure)) {
      const i = idToIndex.get(issue.elementId);
      issues.push({
        severity: issue.severity,
        path: i === undefined ? ['data'] : ['data', i, 'props'],
        message: issue.messageNl,
        source: 'elektrisch',
      });
    }
  } catch (e) {
    console.warn('Elektrische controle mislukt', e);
  }

  structure.dispose();
  return { issues, normalizedText, elements };
}
