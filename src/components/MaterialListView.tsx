/**
 * MaterialListView - materiaallijst op basis van het eendraadschema
 */

import React, { useCallback, useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { SponsorSlot } from './SponsorSlot';
import { getShop } from '../utils/monetization';
import { Icon } from './Icon';
import {
  CATEGORY_ORDER,
  MaterialCategory,
  MaterialListSettings,
  MaterialRow,
  buildMaterialRows,
  computeMaterialRows,
  materialRowsToCsv,
  normalizeMaterialListSettings,
  rowTotal,
  toNumberOrNull,
} from '../materials/materialList';

const euro = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' });

function formatQty(n: number | null): string {
  if (n == null) return '';
  return String(Math.round(n * 1000) / 1000).replace('.', ',');
}

function getStructure(): any {
  return (globalThis as any).structure ?? null;
}

function readSettings(): MaterialListSettings {
  return normalizeMaterialListSettings(getStructure()?.properties?.materiaallijst);
}

function writeSettings(settings: MaterialListSettings, undoKey: string) {
  const structure = getStructure();
  if (!structure?.properties) return;
  structure.properties.materiaallijst = settings;
  // Samenvoegsleutel: opeenvolgende wijzigingen in hetzelfde veld vormen één undo-stap
  (globalThis as any).undostruct?.store(`materiaallijst:${undoKey}`);
}

/** Numeriek invoerveld dat pas bij verlaten/Enter doorgeeft, zodat tussentijdse invoer ("1,") mogelijk blijft. */
const NumberField: React.FC<{
  value: number | null;
  placeholder?: string;
  onCommit: (value: number | null) => void;
  ariaLabel: string;
  className?: string;
}> = ({ value, placeholder, onCommit, ariaLabel, className }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value == null ? '' : String(value).replace('.', ','));
  const commit = () => {
    if (draft === null) return;
    const parsed = toNumberOrNull(draft);
    setDraft(null);
    if (parsed !== value) onCommit(parsed);
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      className={className}
      aria-label={ariaLabel}
      value={shown}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
};

const TextField: React.FC<{
  value: string;
  placeholder?: string;
  onCommit: (value: string) => void;
  ariaLabel: string;
  className?: string;
}> = ({ value, placeholder, onCommit, ariaLabel, className }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const v = draft;
    setDraft(null);
    if (v !== value) onCommit(v);
  };
  return (
    <input
      type="text"
      className={className}
      aria-label={ariaLabel}
      value={draft ?? value}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
};

export const MaterialListView: React.FC = () => {
  const { structure } = useApp();
  // Teller om na een wijziging opnieuw te renderen (instellingen staan in de legacy structure)
  const [revision, setRevision] = useState(0);
  const [hideEmpty, setHideEmpty] = useState(false);

  const settings = useMemo(() => readSettings(), [structure, revision]);
  const computed = useMemo(() => computeMaterialRows(getStructure()), [structure, revision]);
  const rows = useMemo(() => buildMaterialRows(computed, settings), [computed, settings]);

  const update = useCallback((undoKey: string, mutate: (s: MaterialListSettings) => void) => {
    const next = readSettings();
    mutate(next);
    writeSettings(next, undoKey);
    setRevision((r) => r + 1);
  }, []);

  const setOverride = (key: string, field: 'quantity' | 'price' | 'note', value: any) => {
    update(`${key}:${field}`, (s) => {
      const o = { ...(s.overrides[key] ?? {}) };
      if (value === null || value === undefined || value === '') delete (o as any)[field];
      else (o as any)[field] = value;
      if (Object.keys(o).length === 0) delete s.overrides[key];
      else s.overrides[key] = o;
    });
  };

  const setExtra = (id: string, field: string, value: any) => {
    update(`extra:${id}:${field}`, (s) => {
      const e = s.extra.find((x) => x.id === id);
      if (e) (e as any)[field] = value;
    });
  };

  const addExtra = () => {
    update('extra:add', (s) => {
      s.extra.push({
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        category: 'Extra',
        description: '',
        quantity: 1,
        unit: 'st',
        price: null,
        note: '',
      });
    });
  };

  const removeExtra = (id: string) => {
    update(`extra:remove:${id}`, (s) => {
      s.extra = s.extra.filter((x) => x.id !== id);
    });
  };

  const resetOverrides = () => {
    if (!window.confirm('Alle manuele aanpassingen aan aantallen, prijzen en opmerkingen wissen? Extra regels blijven behouden.')) return;
    update('reset', (s) => {
      s.overrides = {};
    });
  };

  const togglePrices = () => {
    update('showPrices', (s) => {
      s.showPrices = !s.showPrices;
    });
  };

  const showPrices = settings.showPrices;
  const visibleRows = hideEmpty ? rows.filter((r) => r.isExtra || (r.quantity ?? 0) > 0) : rows;
  const grouped = CATEGORY_ORDER.map((cat) => ({
    category: cat,
    rows: visibleRows.filter((r) => r.category === cat),
  })).filter((g) => g.rows.length > 0);

  const grandTotal = rows.reduce((sum, r) => sum + (rowTotal(r) ?? 0), 0);
  const missingCableLengths = rows.filter((r) => !r.isExtra && r.unit === 'm' && r.quantity == null).length;
  const filenameBase = String(getStructure()?.properties?.filename ?? 'eendraadschema').replace(/\.(eds|json)$/i, '');

  const handleExportCsv = () => {
    const csv = materialRowsToCsv(visibleRows, showPrices);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenameBase} - materiaallijst.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrint = () => window.print();

  const colCount = 6 + (showPrices ? 2 : 0);
  const shop = getShop();

  const renderRow = (row: MaterialRow) => {
    const isCable = row.unit === 'm';
    const total = rowTotal(row);
    if (row.isExtra) {
      const id = row.key.slice('extra|'.length);
      return (
        <tr key={row.key} className="matlist-extra">
          <td>
            <TextField
              className="matlist-input matlist-input-wide"
              ariaLabel="Omschrijving"
              placeholder="Omschrijving"
              value={row.description}
              onCommit={(v) => setExtra(id, 'description', v)}
            />
            <select
              className="matlist-input matlist-category-select no-print"
              aria-label="Categorie"
              value={row.category}
              onChange={(e) => setExtra(id, 'category', e.target.value as MaterialCategory)}
            >
              {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </td>
          <td className="matlist-num">
            <NumberField className="matlist-input matlist-input-num" ariaLabel="Aantal" value={row.quantity} onCommit={(v) => setExtra(id, 'quantity', v)} />
          </td>
          <td>
            <TextField className="matlist-input matlist-input-unit" ariaLabel="Eenheid" value={row.unit} onCommit={(v) => setExtra(id, 'unit', v)} />
          </td>
          <td className="matlist-muted">manueel toegevoegd</td>
          <td>
            <TextField className="matlist-input matlist-input-wide" ariaLabel="Opmerking" value={row.note} onCommit={(v) => setExtra(id, 'note', v)} />
          </td>
          {showPrices && (
            <>
              <td className="matlist-num">
                <NumberField className="matlist-input matlist-input-num" ariaLabel="Eenheidsprijs" value={row.price} onCommit={(v) => setExtra(id, 'price', v)} />
              </td>
              <td className="matlist-num">{total != null ? euro.format(total) : ''}</td>
            </>
          )}
          <td className="no-print matlist-actions">
            <button className="btn btn-ghost btn-icon" title="Regel verwijderen" aria-label="Regel verwijderen" onClick={() => removeExtra(id)}>
              <Icon name="trash" size={15} />
            </button>
          </td>
        </tr>
      );
    }

    return (
      <tr key={row.key}>
        <td>
          <div className="matlist-desc">{row.description}</div>
          {row.details && <div className="matlist-details">{row.details}</div>}
        </td>
        <td className="matlist-num">
          <NumberField
            className={`matlist-input matlist-input-num${row.quantityOverridden ? ' matlist-overridden' : ''}`}
            ariaLabel={isCable ? 'Lengte in meter' : 'Aantal'}
            placeholder={isCable ? '? m' : String(row.count)}
            value={row.quantity}
            onCommit={(v) => setOverride(row.key, 'quantity', v)}
          />
        </td>
        <td>{row.unit}</td>
        <td className="matlist-muted">
          {isCable
            ? `${row.count} ${row.count === 1 ? 'kring/leiding' : 'kringen/leidingen'}`
            : row.quantityOverridden
              ? <>geteld: {row.count}{' '}
                  <button className="matlist-link no-print" onClick={() => setOverride(row.key, 'quantity', null)} title="Terug naar het getelde aantal">herstel</button>
                </>
              : `${row.count}`}
        </td>
        <td>
          <TextField className="matlist-input matlist-input-wide" ariaLabel="Opmerking" value={row.note} onCommit={(v) => setOverride(row.key, 'note', v)} />
        </td>
        {showPrices && (
          <>
            <td className="matlist-num">
              <NumberField className="matlist-input matlist-input-num" ariaLabel="Eenheidsprijs" value={row.price} onCommit={(v) => setOverride(row.key, 'price', v)} />
            </td>
            <td className="matlist-num">{total != null ? euro.format(total) : ''}</td>
          </>
        )}
        <td className="no-print matlist-actions">
          {shop && (
            <a
              className="btn btn-ghost btn-icon matlist-shop-link"
              href={shop.link(row.description)}
              target="_blank"
              rel="sponsored noopener noreferrer"
              title={`Zoek "${row.description}" op ${shop.name} (affiliate-link)`}
              aria-label={`Zoek ${row.description} op ${shop.name}`}
            >
              <Icon name="cart" size={15} />
            </a>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="page matlist-page">
      <div className="page-inner">
        <header className="page-header matlist-header">
          <div>
            <p className="page-eyebrow">Materiaallijst</p>
            <h1 className="page-title">{filenameBase}</h1>
            <p className="page-subtitle no-print">
              Automatisch opgemaakt op basis van het eendraadschema. Pas aantallen aan, vul de kabellengtes in en
              voeg eigen regels toe. Je aanpassingen worden mee opgeslagen in het bestand.
            </p>
          </div>
          <div className="matlist-toolbar no-print">
            <label className="matlist-check">
              <input type="checkbox" checked={showPrices} onChange={togglePrices} /> Prijzen
            </label>
            <label className="matlist-check">
              <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} /> Verberg lege regels
            </label>
            <button className="btn" onClick={resetOverrides} title="Manuele aanpassingen wissen">
              <Icon name="refresh" size={15} /> Herstel
            </button>
            <button className="btn" onClick={handleExportCsv}>
              <Icon name="download" size={15} /> CSV
            </button>
            <button className="btn btn-primary" onClick={handlePrint}>
              <Icon name="printer" size={15} /> Afdrukken
            </button>
          </div>
        </header>

        {missingCableLengths > 0 && (
          <div className="matlist-hint no-print">
            <Icon name="info" size={15} />
            <span>
              Het eendraadschema bevat geen kabellengtes. Vul de lengte in meter in bij {missingCableLengths}{' '}
              {missingCableLengths === 1 ? 'kabeltype' : 'kabeltypes'}.
            </span>
          </div>
        )}

        <div className="card matlist-card">
          <div className="matlist-table-wrap">
            <table className="matlist-table">
              <thead>
                <tr>
                  <th>Omschrijving</th>
                  <th className="matlist-num">Aantal</th>
                  <th>Eenh.</th>
                  <th>In schema</th>
                  <th>Opmerking</th>
                  {showPrices && <th className="matlist-num">Prijs/eenh.</th>}
                  {showPrices && <th className="matlist-num">Totaal</th>}
                  <th className="no-print" />
                </tr>
              </thead>
              {grouped.length === 0 ? (
                <tbody>
                  <tr>
                    <td colSpan={colCount} className="matlist-empty">
                      Er staan nog geen elementen in het eendraadschema.
                    </td>
                  </tr>
                </tbody>
              ) : (
                grouped.map((group) => (
                  <tbody key={group.category}>
                    <tr className="matlist-group">
                      <th colSpan={colCount}>{group.category}</th>
                    </tr>
                    {group.rows.map(renderRow)}
                  </tbody>
                ))
              )}
              {showPrices && (
                <tfoot>
                  <tr>
                    <th colSpan={colCount - 2} className="matlist-num">Totaal (excl. regels zonder prijs of aantal)</th>
                    <th className="matlist-num">{euro.format(grandTotal)}</th>
                    <th className="no-print" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <div className="matlist-footer no-print">
            <button className="btn" onClick={addExtra}>
              <Icon name="plus" size={15} /> Regel toevoegen
            </button>
            {shop && (
              <p className="matlist-affiliate-note">
                <Icon name="cart" size={13} /> Met het winkelkarretje zoek je het materiaal op {shop.name}. Dit zijn
                affiliate-links: koop je daar iets, dan krijgt dit project een kleine commissie, zonder meerkost voor jou.
              </p>
            )}
          </div>
        </div>
        <SponsorSlot place="materials" />
      </div>
    </div>
  );
};
