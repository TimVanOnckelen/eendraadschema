/**
 * Bouwt het JSON-schema van het bestandsformaat (.json / uitgepakte .eds).
 * De eigenschappen per elementtype komen uit de typecatalogus, zodat het schema
 * automatisch mee evolueert met de code.
 */

import { getTypeCatalog, PropInfo, TypeInfo } from './typeCatalog';

type Schema = Record<string, unknown>;

const fmt = (value: unknown) => (typeof value === 'string' ? `"${value}"` : JSON.stringify(value));

function propSchema(info: PropInfo, typeName: string): Schema {
  const lines = [`**${info.label}**${info.label !== info.name ? ` (\`${info.name}\`)` : ''} — ${typeName || 'element'}`];
  if (info.options.length) lines.push(`Keuzes: ${info.options.map(o => `\`${o}\``).join(', ')}`);
  else if (info.suggestions.length) lines.push(`Gebruikelijke waarden: ${info.suggestions.map(o => `\`${o}\``).join(', ')}`);
  if (info.kind === 'checkbox') lines.push('Vinkvak: `true` of `false`.');
  if (info.defaultValue !== undefined) lines.push(`Standaard: \`${fmt(info.defaultValue)}\``);

  const schema: Schema = { markdownDescription: lines.join('\n\n') };
  if (info.defaultValue !== undefined) schema.default = info.defaultValue;

  // Keuzes als `examples`: Monaco stelt ze voor bij autocomplete, maar oude bestanden met
  // verouderde waarden geven geen waarschuwing. Die controle doet validate.ts (als info).
  if (info.suggestions.length) schema.examples = [...info.suggestions];
  switch (info.valueType) {
    case 'boolean': schema.type = 'boolean'; break;
    case 'number': schema.type = ['number', 'string']; break;
    case 'string': schema.type = ['string', 'number', 'null']; break;
    default: break;
  }
  return schema;
}

function typeBranch(info: TypeInfo, allTypes: string[]): Schema {
  const properties: Record<string, Schema> = {};
  for (const prop of info.props.values()) properties[prop.name] = propSchema(prop, info.type);
  properties.type = {
    enum: allTypes,
    markdownDescription: `**Type** van het element. Bij wijzigen worden ontbrekende eigenschappen aangevuld met hun standaardwaarde.\n\nToegelaten kinderen: ${info.allowedChildTypes.filter(Boolean).map(t => `\`${t}\``).join(', ') || '_geen_'}`,
  };
  return {
    if: { properties: { type: { const: info.type } }, required: ['type'] },
    then: { properties },
  };
}

let cachedSchema: Schema | null = null;

export function buildFileSchema(): Schema {
  if (cachedSchema) return cachedSchema;
  const catalog = getTypeCatalog();
  const allTypes = ['', ...[...catalog.keys()].sort((a, b) => a.localeCompare(b))];

  const props: Schema = {
    type: 'object',
    markdownDescription: 'Eigenschappen van het element. Welke velden bestaan hangt af van `type`.',
    required: ['type'],
    properties: {
      type: { enum: allTypes, markdownDescription: '**Type** van het element.' },
    },
    allOf: [...catalog.values()].map(info => typeBranch(info, allTypes)),
  };

  const element: Schema = {
    type: 'object',
    required: ['id', 'parent', 'props'],
    defaultSnippets: [],
    properties: {
      id: { type: 'integer', minimum: 1, markdownDescription: 'Uniek **id** van het element. Wordt gebruikt in `parent`, `id[]` en `sitplanjson.elements[].electroItemId`.' },
      parent: { type: 'integer', minimum: 0, markdownDescription: '**id van de ouder**, of `0` voor een element zonder ouder.' },
      indent: { type: 'integer', minimum: 0, markdownDescription: 'Insprongniveau (wordt bij het laden herberekend).' },
      collapsed: { type: 'boolean', markdownDescription: 'Ingeklapt in de boomweergave.' },
      sourcelist: { type: 'null', markdownDescription: 'Interne verwijzing, altijd `null` in een bestand.' },
      props,
    },
    additionalProperties: true,
  };

  const page: Schema = {
    type: 'object',
    properties: {
      height: { type: 'number' },
      start: { type: 'number', markdownDescription: 'Startpositie (px) van deze pagina in het schema.' },
      stop: { type: 'number', markdownDescription: 'Eindpositie (px) van deze pagina in het schema.' },
      info: { type: ['string', 'null'], markdownDescription: 'Tekst in het informatievak van de pagina.' },
    },
  };

  const sitplanElement: Schema = {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, markdownDescription: 'Pagina van het situatieschema.' },
      posx: { type: 'number' }, posy: { type: 'number' },
      sizex: { type: 'number' }, sizey: { type: 'number' },
      labelposx: { type: 'number' }, labelposy: { type: 'number' },
      labelfontsize: { type: 'number' },
      labelfree: { type: 'boolean', markdownDescription: 'Label staat vrij (versleept) en volgt `adreslocation` niet meer.' },
      labeloffsetx: { type: 'number', markdownDescription: 'Horizontale afstand van het midden van het vrije label tot het midden van het symbool.' },
      labeloffsety: { type: 'number', markdownDescription: 'Verticale afstand van het midden van het vrije label tot het midden van het symbool.' },
      labelrotate: { type: 'number', markdownDescription: 'Rotatie van het label in graden, los van de rotatie van het symbool.' },
      adrestype: { enum: ['auto', 'manueel', null], markdownDescription: 'Adres automatisch uit het eendraadschema of manueel.' },
      adres: { type: ['string', 'null'] },
      adreslocation: { enum: ['links', 'rechts', 'boven', 'onder', null] },
      rotate: { type: 'number', markdownDescription: 'Rotatie in graden.' },
      scale: { type: 'number' },
      movable: { type: 'boolean' },
      svg: { type: 'string', markdownDescription: 'SVG-inhoud (leeg voor symbolen uit het eendraadschema).' },
      electroItemId: { type: ['integer', 'null'], markdownDescription: '**id** van het gekoppelde element in het eendraadschema, of `null`.' },
      wall: { type: 'object' }, window: { type: 'object' }, door: { type: 'object' },
    },
  };

  cachedSchema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    title: 'Eendraadschema',
    type: 'object',
    required: ['data', 'id', 'active', 'length', 'curid'],
    properties: {
      length: { type: 'integer', minimum: 0, markdownDescription: 'Aantal elementen. Wordt automatisch gelijkgezet met `data.length` bij toepassen.' },
      data: { type: 'array', items: element, markdownDescription: 'Alle elementen van het eendraadschema.' },
      active: { type: 'array', items: { type: 'boolean' }, markdownDescription: 'Per element in `data`: actief (`true`) of verwijderd (`false`).' },
      id: { type: 'array', items: { type: 'integer' }, markdownDescription: 'Per element in `data` het id. Wordt automatisch gesynchroniseerd met `data[].id`.' },
      curid: { type: 'integer', minimum: 1, markdownDescription: 'Volgende vrije id. Wordt automatisch verhoogd indien nodig.' },
      mode: { type: 'string' },
      idToOrdinalMap: {},
      properties: {
        type: 'object',
        properties: {
          filename: { type: 'string', markdownDescription: 'Bestandsnaam.' },
          owner: { type: 'string', markdownDescription: 'Eigenaar / adres (HTML `<br>` voor nieuwe regels).' },
          installer: { type: 'string', markdownDescription: 'Installateur.' },
          control: { type: 'string', markdownDescription: 'Keuringsorganisme.' },
          info: { type: 'string', markdownDescription: 'Info over de aansluiting, bv. `1 x 230V + N ~50 Hz`.' },
          dpi: { type: 'number' },
          currentView: { type: ['string', 'null'] },
          disableEDSCompression: { type: 'boolean', markdownDescription: 'EDS-bestanden niet comprimeren.' },
          legacySchakelaars: { type: ['boolean', 'null'], markdownDescription: 'Geïsoleerde schakelaars tekenen met een streepje.' },
          materiaallijst: { type: 'object', markdownDescription: 'Aanpassingen aan de materiaallijst.' },
        },
      },
      print_table: {
        type: 'object',
        properties: {
          height: { type: 'number' },
          maxwidth: { type: 'number' },
          displaypage: { type: 'integer' },
          modevertical: { enum: ['alles', 'kies'], markdownDescription: '`alles`: volledige hoogte afdrukken, `kies`: `starty`–`stopy`.' },
          starty: { type: 'number' },
          stopy: { type: 'number' },
          papersize: { enum: ['A4', 'A3'] },
          scale: { type: 'number' },
          enableAutopage: { type: 'boolean', markdownDescription: 'Automatische paginering.' },
          printPageMode: { enum: ['all', 'custom'] },
          printPageRange: { type: 'string', markdownDescription: 'Bv. `1-2, 4`.' },
          pages: { type: 'array', items: page },
          pagemarkers: {},
        },
      },
      sitplan: {}, sitplanview: {},
      sitplanjson: {
        type: ['object', 'null'],
        markdownDescription: 'Situatieschema.',
        properties: {
          numPages: { type: 'integer', minimum: 1 },
          activePage: { type: 'integer', minimum: 1 },
          defaults: { type: 'object' },
          kringColors: { type: ['object', 'null'] },
          elements: { type: 'array', items: sitplanElement },
        },
      },
    },
  };
  return cachedSchema;
}

/** Standaardeigenschappen van een type, bv. om een nieuw element in te voegen. */
export function defaultPropsFor(type: string): Record<string, unknown> {
  const info = getTypeCatalog().get(type);
  return info ? { ...info.defaults } : { type };
}
