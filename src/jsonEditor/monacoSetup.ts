/**
 * Monaco-editor (de editor van VS Code) voor de JSON van het eendraadschema.
 * Dit bestand wordt enkel dynamisch geladen wanneer de JSON-editor geopend wordt,
 * zodat de rest van de applicatie niet zwaarder wordt.
 */

import * as monaco from 'monaco-editor/esm/vs/editor/edcore.main';
import 'monaco-editor/esm/vs/language/json/monaco.contribution';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import { findNodeAtLocation, getLocation, modify, Node, parseTree } from 'jsonc-parser';
import { buildFileSchema, defaultPropsFor } from './jsonSchema';
import { getTypeCatalog } from './typeCatalog';
import { ElementSummary, summarizeElements } from './validate';

export type Monaco = typeof monaco;
export { monaco };

export const MODEL_URI = 'eendraadschema://schema/eendraadschema.json';
const SCHEMA_URI = 'eendraadschema://schema/eendraadschema.schema.json';

let initialized = false;

/** Verwijzingen naar elementen: in deze velden staat een element-id. */
const isIdReference = (path: Array<string | number>) => {
  const last = path[path.length - 1];
  return (path[0] === 'data' && path.length === 3 && last === 'parent')
    || (path[0] === 'sitplanjson' && last === 'electroItemId');
};

/** Tekst parsen met cache per modelversie (hints, hover en autocomplete vragen dit vaak op). */
const treeCache = new WeakMap<monaco.editor.ITextModel, { version: number; tree: Node | undefined; elements: ElementSummary[] }>();
function analyse(model: monaco.editor.ITextModel) {
  const version = model.getVersionId();
  const cached = treeCache.get(model);
  if (cached && cached.version === version) return cached;
  const tree = parseTree(model.getValue());
  let elements: ElementSummary[] = [];
  try {
    const dataNode = tree && findNodeAtLocation(tree, ['data']);
    if (dataNode?.children) {
      elements = summarizeElements({
        data: dataNode.children.map(child => {
          const value: Record<string, unknown> = {};
          for (const prop of child.children ?? []) {
            const [key, val] = prop.children ?? [];
            if (!key || !val) continue;
            if (key.value === 'props' && val.type === 'object') {
              const props: Record<string, unknown> = {};
              for (const p of val.children ?? []) {
                const [k, v] = p.children ?? [];
                if (k && v && v.type !== 'object' && v.type !== 'array') props[k.value] = v.value;
              }
              value.props = props;
            } else if (val.type !== 'object' && val.type !== 'array') {
              value[key.value] = val.value;
            }
          }
          return value;
        }),
      });
    }
  } catch {
    elements = [];
  }
  const entry = { version, tree, elements };
  treeCache.set(model, entry);
  return entry;
}

const labelFor = (elements: ElementSummary[], id: number) => {
  if (id === 0) return 'geen ouder';
  const el = elements.find(e => e.id === id);
  return el ? el.label : 'bestaat niet';
};

const rangeOf = (model: monaco.editor.ITextModel, offset: number, length: number) => {
  const start = model.getPositionAt(offset);
  const end = model.getPositionAt(offset + length);
  return new monaco.Range(start.lineNumber, start.column, end.lineNumber, end.column);
};

function formattingFor(model: monaco.editor.ITextModel) {
  const options = model.getOptions();
  return { insertSpaces: options.insertSpaces, tabSize: options.tabSize, eol: model.getEOL() };
}

/** Pas jsonc-parser edits toe als één ongedaan-te-maken stap in Monaco. */
function toMonacoEdits(model: monaco.editor.ITextModel, edits: ReturnType<typeof modify>) {
  return edits.map(edit => ({ range: rangeOf(model, edit.offset, edit.length), text: edit.content }));
}

export function setupMonaco(): Monaco {
  if (initialized) return monaco;
  initialized = true;

  (self as any).MonacoEnvironment = {
    getWorker(_: unknown, label: string) {
      return label === 'json' ? new JsonWorker() : new EditorWorker();
    },
  };

  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    validate: true,
    allowComments: false,
    trailingCommas: 'error',
    schemaValidation: 'warning',
    enableSchemaRequest: false,
    schemas: [{ uri: SCHEMA_URI, fileMatch: [MODEL_URI], schema: buildFileSchema() }],
  });

  // --- Inlay hints: toon achter elk id/parent welk element het is --------------
  monaco.languages.registerInlayHintsProvider('json', {
    provideInlayHints(model, range) {
      if (model.uri.toString() !== MODEL_URI) return { hints: [], dispose() {} };
      const { tree, elements } = analyse(model);
      const hints: monaco.languages.InlayHint[] = [];
      const dataNode = tree && findNodeAtLocation(tree, ['data']);
      const addHint = (node: Node | undefined, text: string) => {
        if (!node) return;
        const pos = model.getPositionAt(node.offset + node.length);
        if (!range.containsPosition(pos)) return;
        hints.push({ position: pos, label: `  ${text}`, paddingLeft: true, kind: monaco.languages.InlayHintKind.Type });
      };
      dataNode?.children?.forEach(child => {
        const idNode = findNodeAtLocation(child, ['id']);
        const parentNode = findNodeAtLocation(child, ['parent']);
        if (idNode && typeof idNode.value === 'number') addHint(idNode, labelFor(elements, idNode.value));
        if (parentNode && typeof parentNode.value === 'number') addHint(parentNode, `↑ ${labelFor(elements, parentNode.value)}`);
      });
      const sitplanNode = tree && findNodeAtLocation(tree, ['sitplanjson', 'elements']);
      sitplanNode?.children?.forEach(child => {
        const ref = findNodeAtLocation(child, ['electroItemId']);
        if (ref && typeof ref.value === 'number') addHint(ref, `→ ${labelFor(elements, ref.value)}`);
      });
      return { hints, dispose() {} };
    },
  });

  // --- Autocomplete --------------------------------------------------------------
  monaco.languages.registerCompletionItemProvider('json', {
    triggerCharacters: [' ', ':', '[', ','],
    provideCompletionItems(model, position) {
      if (model.uri.toString() !== MODEL_URI) return { suggestions: [] };
      const offset = model.getOffsetAt(position);
      const location = getLocation(model.getValue(), offset);
      const { elements } = analyse(model);
      const word = model.getWordUntilPosition(position);
      const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
      const suggestions: monaco.languages.CompletionItem[] = [];

      // Id van een bestaand element voorstellen bij parent / electroItemId.
      if (!location.isAtPropertyKey && isIdReference(location.path)) {
        const currentIndex = location.path[0] === 'data' ? location.path[1] : -1;
        if (location.path[location.path.length - 1] === 'parent') {
          suggestions.push({
            label: { label: '0', description: 'geen ouder' },
            kind: monaco.languages.CompletionItemKind.Value,
            insertText: '0', range, sortText: '0000',
          });
        }
        for (const el of elements) {
          if (el.index === currentIndex) continue;
          suggestions.push({
            label: { label: String(el.id), description: el.label },
            kind: monaco.languages.CompletionItemKind.Reference,
            detail: `data[${el.index}]`,
            insertText: String(el.id),
            filterText: `${el.id} ${el.label}`,
            range,
            sortText: String(el.id).padStart(4, '0'),
          });
        }
        return { suggestions };
      }

      // Nieuw element invoegen in data[].
      if (location.path.length === 2 && location.path[0] === 'data' && typeof location.path[1] === 'number'
        && !location.isAtPropertyKey && location.previousNode === undefined) {
        const nextId = elements.reduce((m, e) => Math.max(m, e.id), 0) + 1;
        const indentUnit = model.getOptions().insertSpaces ? ' '.repeat(model.getOptions().tabSize) : '\t';
        // Komma's rond het nieuwe element: erna als er nog een element volgt, ervoor als er één voorafgaat.
        const text = model.getValue();
        const wordStart = model.getOffsetAt({ lineNumber: position.lineNumber, column: word.startColumn });
        const nextChar = /^\s*(\S)/.exec(text.slice(model.getOffsetAt({ lineNumber: position.lineNumber, column: word.endColumn })))?.[1];
        const prevMatch = /(\S)\s*$/.exec(text.slice(Math.max(0, wordStart - 2000), wordStart));
        const additionalTextEdits: monaco.languages.TextEdit[] = [];
        if (prevMatch && prevMatch[1] === '}') {
          const prevOffset = wordStart - (prevMatch[0].length);
          const pos = model.getPositionAt(prevOffset + 1);
          additionalTextEdits.push({ range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column), text: ',' });
        }
        const trailingComma = nextChar === '{' ? ',' : '';
        for (const type of getTypeCatalog().keys()) {
          const element = { id: nextId, parent: 0, indent: 0, collapsed: false, props: defaultPropsFor(type) };
          // Monaco past de inspringing van snippets zelf aan de huidige regel aan.
          const json = JSON.stringify(element, null, indentUnit)
            .replace(/[\\$}]/g, ch => `\\${ch}`)
            .replace('"parent": 0', '"parent": ${1:0}') + trailingComma;
          suggestions.push({
            label: { label: `+ ${type}`, description: `nieuw element (id ${nextId})` },
            kind: monaco.languages.CompletionItemKind.Snippet,
            documentation: { value: `Voegt een **${type}** in met alle standaardeigenschappen.\n\nVul daarna \`parent\` in: Ctrl+Spatie toont de bestaande elementen.` },
            insertText: json,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            range,
            additionalTextEdits,
            sortText: `zz${type}`,
          });
        }
        return { suggestions };
      }
      return { suggestions };
    },
  });

  // --- Hover op id-verwijzingen --------------------------------------------------
  monaco.languages.registerHoverProvider('json', {
    provideHover(model, position) {
      if (model.uri.toString() !== MODEL_URI) return null;
      const location = getLocation(model.getValue(), model.getOffsetAt(position));
      const node = location.previousNode;
      if (!node || node.type !== 'number') return null;
      const isId = location.path[0] === 'data' && location.path.length === 3 && location.path[2] === 'id';
      if (!isId && !isIdReference(location.path)) return null;
      const { elements } = analyse(model);
      const el = elements.find(e => e.id === node.value);
      if (!el) return { contents: [{ value: node.value === 0 ? 'Geen ouder (bovenste niveau).' : `⚠️ Er bestaat geen element met id ${node.value}.` }] };
      const children = elements.filter(e => e.parent === el.id);
      const parent = elements.find(e => e.id === el.parent);
      return {
        range: rangeOf(model, node.offset, node.length),
        contents: [
          { value: `**${el.label}** · id ${el.id} · \`data[${el.index}]\`` },
          { value: `Ouder: ${parent ? `${parent.label} (${parent.id})` : 'geen'}\n\nKinderen: ${children.length ? children.map(c => `${c.label} (${c.id})`).join(', ') : 'geen'}` },
        ],
      };
    },
  });

  // --- Quick fixes: props aanvullen / opschonen na wijzigen van het type ---------
  monaco.languages.registerCodeActionProvider('json', {
    provideCodeActions(model, range) {
      if (model.uri.toString() !== MODEL_URI) return { actions: [], dispose() {} };
      const location = getLocation(model.getValue(), model.getOffsetAt(range.getStartPosition()));
      if (location.path[0] !== 'data' || typeof location.path[1] !== 'number') return { actions: [], dispose() {} };
      const index = location.path[1];
      const { tree } = analyse(model);
      const propsNode = tree && findNodeAtLocation(tree, ['data', index, 'props']);
      const typeNode = propsNode && findNodeAtLocation(propsNode, ['type']);
      if (!propsNode || !typeNode || typeof typeNode.value !== 'string') return { actions: [], dispose() {} };
      const info = getTypeCatalog().get(typeNode.value);
      if (!info) return { actions: [], dispose() {} };

      const current: Record<string, unknown> = {};
      for (const prop of propsNode.children ?? []) {
        const [k, v] = prop.children ?? [];
        if (k && v) current[k.value] = JSON.parse(model.getValue().substr(v.offset, v.length));
      }
      const missing = Object.keys(info.defaults).filter(k => !(k in current));
      const unknown = Object.keys(current).filter(k => !info.props.has(k));
      const actions: monaco.languages.CodeAction[] = [];
      const text = model.getValue();
      const fmt = formattingFor(model);

      const makeAction = (title: string, nextProps: Record<string, unknown>): monaco.languages.CodeAction => {
        const edits = modify(text, ['data', index, 'props'], nextProps, { formattingOptions: fmt });
        return {
          title,
          kind: 'quickfix',
          isPreferred: true,
          edit: {
            edits: toMonacoEdits(model, edits).map(textEdit => ({
              resource: model.uri, textEdit, versionId: model.getVersionId(),
            })),
          },
        };
      };

      if (missing.length) {
        const next = { ...current };
        for (const k of missing) next[k] = info.defaults[k];
        actions.push(makeAction(`${info.type}: ${missing.length} ontbrekende eigenschap(pen) aanvullen (${missing.join(', ')})`, next));
      }
      if (unknown.length) {
        const next = { ...current };
        for (const k of unknown) delete next[k];
        actions.push(makeAction(`${info.type}: ${unknown.length} onbekende eigenschap(pen) verwijderen (${unknown.join(', ')})`, next));
      }
      if (missing.length && unknown.length) {
        const next: Record<string, unknown> = {};
        for (const k of Object.keys(info.defaults)) next[k] = k in current ? current[k] : info.defaults[k];
        for (const k of Object.keys(current)) if (info.props.has(k)) next[k] = current[k];
        actions.push(makeAction(`${info.type}: eigenschappen in orde brengen (aanvullen en opschonen)`, next));
      }
      return { actions, dispose() {} };
    },
  });

  return monaco;
}

/** Zet een pad (bv. ['data', 3, 'parent']) om naar een bereik in het model. */
export function rangeForPath(model: monaco.editor.ITextModel, path: Array<string | number>): monaco.Range {
  const tree = analyse(model).tree;
  let node: Node | undefined;
  for (let n = path.length; n >= 0 && !node; n--) {
    node = tree ? findNodeAtLocation(tree, path.slice(0, n)) : undefined;
  }
  if (!node) return new monaco.Range(1, 1, 1, 2);
  // Voor objecten/lijsten markeren we enkel de eerste regel, anders kleurt de hele blok.
  if (node.type === 'object' || node.type === 'array') {
    const anchor = node.parent?.type === 'property' ? node.parent : node;
    const start = model.getPositionAt(anchor.offset);
    return new monaco.Range(start.lineNumber, start.column, start.lineNumber, model.getLineMaxColumn(start.lineNumber));
  }
  return rangeOf(model, node.offset, node.length);
}
