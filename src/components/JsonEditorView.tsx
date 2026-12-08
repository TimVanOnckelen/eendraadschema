/**
 * JsonEditorView - het volledige schema bewerken als JSON, met typecontrole en intellisense.
 *
 * Wijzigingen worden live toegepast zodra de JSON geldig is en er geen blokkerende fouten zijn.
 * Alle wijzigingen van één bewerkingssessie vormen samen één stap in ongedaan maken.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { loadFromText } from '../importExport/importExport';
import { getTheme } from '../utils/theme';
import type { Issue } from '../jsonEditor/validate';

type MonacoModule = typeof import('../jsonEditor/monacoSetup');
type Editor = import('monaco-editor').editor.IStandaloneCodeEditor;

interface Problem {
  severity: 'error' | 'warning' | 'info';
  message: string;
  source: string;
  line: number;
  column: number;
}

type ApplyState =
  | { kind: 'idle' }
  | { kind: 'applied'; at: string }
  | { kind: 'blocked'; errors: number }
  | { kind: 'paused' };

const UNDO_KEY = 'json-editor';
const DEBOUNCE_MS = 450;
const MARKER_OWNER = 'eendraadschema';

function currentStructureAsJson(): string {
  const structure = (globalThis as any).structure;
  if (!structure) return '{}';
  return JSON.stringify(JSON.parse(structure.toJsonObject(true)), null, 2);
}

const timeNow = () => new Date().toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const severityIcon = { error: 'ban', warning: 'alert', info: 'info' } as const;

export const JsonEditorView: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const monacoRef = useRef<MonacoModule | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastAppliedRef = useRef<string | null>(null);
  const liveRef = useRef(true);
  const ourProblemsRef = useRef<Problem[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const [applyState, setApplyState] = useState<ApplyState>({ kind: 'idle' });
  const [problems, setProblems] = useState<Problem[]>([]);
  const [showProblems, setShowProblems] = useState(true);

  /** Combineer onze meldingen met die van Monaco zelf (syntax + JSON-schema). */
  const refreshProblems = useCallback(() => {
    const mod = monacoRef.current;
    const model = editorRef.current?.getModel();
    if (!mod || !model) return;
    const { monaco } = mod;
    const own = ourProblemsRef.current;
    const builtIn: Problem[] = monaco.editor.getModelMarkers({ resource: model.uri })
      .filter(m => m.owner !== MARKER_OWNER)
      .map(m => ({
        severity: m.severity === monaco.MarkerSeverity.Error ? 'error' : m.severity === monaco.MarkerSeverity.Warning ? 'warning' : 'info',
        message: m.message,
        source: 'schema',
        line: m.startLineNumber,
        column: m.startColumn,
      }));
    const order = { error: 0, warning: 1, info: 2 };
    const all = [...own, ...builtIn].sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);
    setProblems(all);
  }, []);

  /** Valideer de tekst; pas toe als er geen fouten zijn. Geeft true terug als toegepast of ongewijzigd. */
  const validateAndMaybeApply = useCallback(async (forceApply = false): Promise<boolean> => {
    const mod = monacoRef.current;
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!mod || !model) return false;
    const { monaco, rangeForPath } = mod;
    const { validateJsonText } = await import('../jsonEditor/validate');

    const result = validateJsonText(model.getValue());
    const markers = result.issues
      .filter(issue => issue.source !== 'syntax') // Monaco toont syntaxfouten zelf al
      .map((issue: Issue) => {
        const range = rangeForPath(model, issue.path);
        return {
          severity: issue.severity === 'error' ? monaco.MarkerSeverity.Error
            : issue.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Info,
          message: issue.message,
          source: issue.source,
          startLineNumber: range.startLineNumber,
          startColumn: range.startColumn,
          endLineNumber: range.endLineNumber,
          endColumn: range.endColumn,
        };
      });
    monaco.editor.setModelMarkers(model, MARKER_OWNER, markers);
    ourProblemsRef.current = result.issues
      .filter(issue => issue.source !== 'syntax')
      .map((issue, i) => ({
        severity: issue.severity,
        message: issue.message,
        source: issue.source,
        line: markers[i].startLineNumber,
        column: markers[i].startColumn,
      }));
    refreshProblems();

    const errors = result.issues.filter(i => i.severity === 'error').length;
    if (errors > 0 || result.normalizedText === null) {
      setApplyState({ kind: 'blocked', errors: Math.max(errors, 1) });
      return false;
    }
    if (!liveRef.current && !forceApply) {
      setApplyState({ kind: 'paused' });
      return false;
    }
    if (result.normalizedText === lastAppliedRef.current) return true;

    try {
      const g = globalThis as any;
      const view = g.structure?.properties?.currentView;
      const mode = g.structure?.mode;
      loadFromText(result.normalizedText, 0, false, true);
      if (g.structure) {
        g.structure.properties.currentView = view;
        if (mode) g.structure.mode = mode;
      }
      g.undostruct?.store(UNDO_KEY);
      lastAppliedRef.current = result.normalizedText;
      setApplyState({ kind: 'applied', at: timeNow() });
      return true;
    } catch (e) {
      console.error('JSON toepassen mislukt', e);
      setApplyState({ kind: 'blocked', errors: 1 });
      return false;
    }
  }, [refreshProblems]);

  const scheduleValidation = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void validateAndMaybeApply();
    }, DEBOUNCE_MS);
  }, [validateAndMaybeApply]);

  // Editor opzetten (Monaco wordt pas hier geladen).
  useEffect(() => {
    let disposed = false;
    const disposables: Array<{ dispose(): void }> = [];

    (async () => {
      try {
        const mod = await import('../jsonEditor/monacoSetup');
        if (disposed || !hostRef.current) return;
        const monaco = mod.setupMonaco();
        monacoRef.current = mod;

        const uri = monaco.Uri.parse(mod.MODEL_URI);
        monaco.editor.getModel(uri)?.dispose();
        const model = monaco.editor.createModel(currentStructureAsJson(), 'json', uri);
        model.updateOptions({ tabSize: 2, insertSpaces: true });

        const editor = monaco.editor.create(hostRef.current, {
          model,
          theme: getTheme() === 'dark' ? 'vs-dark' : 'vs',
          automaticLayout: true,
          minimap: { enabled: window.innerWidth > 768 },
          fontSize: 13,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          scrollBeyondLastLine: false,
          folding: true,
          foldingStrategy: 'indentation',
          renderValidationDecorations: 'on',
          inlayHints: { enabled: 'on' },
          quickSuggestions: { strings: true, other: true, comments: false },
          suggest: { showWords: false, preview: true },
          formatOnPaste: true,
          stickyScroll: { enabled: true },
          wordWrap: 'off',
          lightbulb: { enabled: monaco.editor.ShowLightbulbIconMode.OnCode },
        });
        editorRef.current = editor;
        // Handig voor automatisatie en tests (bv. Playwright of de MCP-server).
        (globalThis as any).eendraadschemaJsonEditor = editor;

        editor.addAction({
          id: 'eds.apply',
          label: 'Eendraadschema: wijzigingen nu toepassen',
          keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
          run: () => { void validateAndMaybeApply(true); },
        });
        editor.addAction({
          id: 'eds.reload',
          label: 'Eendraadschema: herladen vanuit het schema',
          run: () => reloadFromStructure(),
        });

        disposables.push(
          model.onDidChangeContent(() => scheduleValidation()),
          monaco.editor.onDidChangeMarkers(uris => {
            if (uris.some(u => u.toString() === uri.toString())) refreshProblems();
          }),
          editor,
          model,
          { dispose: () => { delete (globalThis as any).eendraadschemaJsonEditor; } },
        );

        // Thema van de app volgen.
        const observer = new MutationObserver(() => {
          monaco.editor.setTheme(getTheme() === 'dark' ? 'vs-dark' : 'vs');
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        disposables.push({ dispose: () => observer.disconnect() });

        // Begintoestand: wat nu in het schema staat, is al "toegepast".
        const { validateJsonText } = await import('../jsonEditor/validate');
        lastAppliedRef.current = validateJsonText(model.getValue()).normalizedText;
        void validateAndMaybeApply();
        setLoading(false);
        editor.focus();
      } catch (e) {
        console.error('JSON-editor laden mislukt', e);
        setLoadError(e instanceof Error ? e.message : String(e));
        setLoading(false);
      }
    })();

    return () => {
      disposed = true;
      // Openstaande wijziging nog toepassen bij het verlaten van de editor.
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        const cleanup = () => disposables.forEach(d => d.dispose());
        validateAndMaybeApply().then(cleanup, cleanup);
      } else {
        disposables.forEach(d => d.dispose());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadFromStructure = () => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model) return;
    const text = currentStructureAsJson();
    editor.pushUndoStop();
    editor.executeEdits('eds.reload', [{ range: model.getFullModelRange(), text }]);
    editor.pushUndoStop();
  };

  const toggleLive = () => {
    const next = !live;
    liveRef.current = next;
    setLive(next);
    if (next) void validateAndMaybeApply();
    else setApplyState({ kind: 'paused' });
  };

  const goTo = (problem: Problem) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.revealLineInCenter(problem.line);
    editor.setPosition({ lineNumber: problem.line, column: problem.column });
    editor.focus();
  };

  const runAction = (id: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    void editor.getAction(id)?.run();
  };

  const counts = {
    error: problems.filter(p => p.severity === 'error').length,
    warning: problems.filter(p => p.severity === 'warning').length,
    info: problems.filter(p => p.severity === 'info').length,
  };

  const status = (() => {
    switch (applyState.kind) {
      case 'applied': return { cls: 'ok', icon: 'circle-check' as const, text: `Toegepast om ${applyState.at}` };
      case 'blocked': return { cls: 'error', icon: 'ban' as const, text: 'Niet toegepast: los eerst de fouten op' };
      case 'paused': return { cls: 'paused', icon: 'clock' as const, text: 'Live toepassen gepauzeerd (Ctrl+Enter om toe te passen)' };
      default: return { cls: 'ok', icon: 'circle-check' as const, text: 'In sync met het schema' };
    }
  })();

  return (
    <div className="jsoned-page">
      <div className="jsoned-toolbar">
        <div className="jsoned-title">
          <Icon name="code" />
          <span>JSON-editor</span>
        </div>
        <div className={`jsoned-status jsoned-status-${status.cls}`} role="status">
          <Icon name={status.icon} size={14} />
          <span>{status.text}</span>
        </div>
        <div className="jsoned-actions">
          <label className="jsoned-live" title="Geldige wijzigingen meteen toepassen op het schema">
            <input type="checkbox" checked={live} onChange={toggleLive} />
            Live
          </label>
          {!live && (
            <button className="btn btn-primary" onClick={() => void validateAndMaybeApply(true)} title="Ctrl+Enter">
              <Icon name="check" /> Toepassen
            </button>
          )}
          <button className="btn btn-ghost" onClick={() => runAction('editor.action.formatDocument')} title="Shift+Alt+F">
            <Icon name="sparkle" /> Formatteren
          </button>
          <button className="btn btn-ghost" onClick={() => runAction('editor.foldLevel3')} title="Elementen inklappen">
            <Icon name="minus" /> Inklappen
          </button>
          <button className="btn btn-ghost" onClick={() => runAction('editor.unfoldAll')} title="Alles uitklappen">
            <Icon name="plus" /> Uitklappen
          </button>
          <button className="btn btn-ghost" onClick={reloadFromStructure} title="Tekst vervangen door de huidige toestand van het schema">
            <Icon name="refresh" /> Herladen
          </button>
          <button className="btn btn-ghost" onClick={() => runAction('editor.action.quickCommand')} title="Alle commando's (F1)">
            <Icon name="keyboard" />
          </button>
        </div>
      </div>

      <div className="jsoned-body">
        <div className="jsoned-editor" ref={hostRef}>
          {loading && <div className="jsoned-loading">Editor laden…</div>}
          {loadError && <div className="jsoned-loading jsoned-load-error">De editor kon niet geladen worden: {loadError}</div>}
        </div>

        <div className={`jsoned-problems${showProblems ? '' : ' collapsed'}`}>
          <button className="jsoned-problems-header" onClick={() => setShowProblems(!showProblems)}>
            <Icon name={showProblems ? 'chevron-down' : 'chevron-up'} size={14} />
            <span>Problemen</span>
            <span className="jsoned-count jsoned-count-error"><Icon name="ban" size={12} /> {counts.error}</span>
            <span className="jsoned-count jsoned-count-warning"><Icon name="alert" size={12} /> {counts.warning}</span>
            <span className="jsoned-count jsoned-count-info"><Icon name="info" size={12} /> {counts.info}</span>
            <span className="jsoned-hint">Ctrl+Spatie: suggesties · Ctrl+. : snelle oplossingen · F1: commando's</span>
          </button>
          {showProblems && (
            <ul className="jsoned-problem-list">
              {problems.length === 0 && <li className="jsoned-problem-empty">Geen problemen gevonden.</li>}
              {problems.map((p, i) => (
                <li key={i} className={`jsoned-problem jsoned-problem-${p.severity}`} onClick={() => goTo(p)}>
                  <Icon name={severityIcon[p.severity]} size={14} />
                  <span className="jsoned-problem-msg">{p.message}</span>
                  <span className="jsoned-problem-src">{p.source}</span>
                  <span className="jsoned-problem-loc">r. {p.line}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default JsonEditorView;
