# Eendraadschema

> Design and draw one-wire electrical diagrams for Belgian AREI legislation — entirely in the browser

[![Build](https://github.com/TimVanOnckelen/eendraadschema/actions/workflows/build.yml/badge.svg)](https://github.com/TimVanOnckelen/eendraadschema/actions/workflows/build.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![License](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE.md)
[![Version](https://img.shields.io/badge/version-1.1.0-green.svg)](package.json)

![Eendraadschema Screenshot](img/screenshot1.png)

## Live Demo

Try the application online: **[https://eendraadschema.xeweb.be](https://eendraadschema.xeweb.be)**

## Table of Contents

- [About](#about)
- [Features](#features)
- [Getting Started](#getting-started)
- [Technical Stack](#technical-stack)
- [Versioning](#versioning)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgments](#acknowledgments)

## About

Eendraadschema is a browser-based tool for designing one-wire electrical diagrams as required by the **Belgian AREI legislation**. No installation, no server — open the app and start drawing.

## Features

### User Interface

- Modern React 19 component architecture
- Ribbon-based interface with compact button layouts
- Dark mode support
- Responsive design with flexbox layouts

### Schema Editor

- Full React implementation of the electrical schema editor
- All original electrical schema functionality preserved
- Improved rendering performance
- Interactive SVG diagrams

### Situation Plan (Situatieschema)

- Searchable SVG symbol library
- Filter symbols by category
- Drag-and-drop placement of electrical symbols
- Element selection and positioning tools
- Multi-page management
- Zoom controls (25%, 50%, 75%, 100%, 150%, 200%)

### File Management

- Auto-save every 5 seconds
- IndexedDB-based local storage
- Recovery dialog for unsaved changes
- Visual save status indicator
- Import/export `.eds` and `.json` files
- PDF export functionality

### Documentation

- Integrated documentation viewer
- PDF manuals included

### AI assistants (MCP)

AI assistants can read and edit schemas through the
[Model Context Protocol](https://modelcontextprotocol.io). There are two ways to
connect, and both use the same tools (defined in `src/mcp/schemaTools.ts`):

- **In the browser (WebMCP):** the editor registers the tools on the open page when the
  browser supports WebMCP. The assistant edits the schema you have open, and every
  change can be undone. No server is involved.
- **Local MCP server:** [`mcp-server/`](mcp-server/README.md) runs the app in headless
  Chromium and offers the tools to Claude Desktop, Claude Code and other MCP clients
  over stdio. It adds `file_open`, `file_save` and `schema_render` (a PNG preview).

| Tool | Purpose |
|---|---|
| `schema_get` | List elements (id, type, parent, depth, name, number), paged with `offset`/`limit` |
| `schema_get_tree` | The whole schema as a nested tree |
| `schema_get_element` | One element with all properties and the types allowed below it |
| `schema_list_types` | Element types allowed at the root or below a parent |
| `schema_describe_type` | Properties of an element type and their default values |
| `schema_add_element` | Add an element as the last child of a parent, or before/after a sibling, optionally with initial properties |
| `schema_update_element` | Change properties of an element |
| `schema_change_type` | Change the type of an element |
| `schema_delete_element` | Delete an element and its children (requires `confirm: true`) |
| `schema_validate` | Indicative AREI checks: unnamed or unprotected circuits, more than 8 socket outlets per circuit, breaker too large for the cable section |
| `schema_new` | Start a new default schema (requires `confirm: true`) |
| `schema_export` | Return the schema as `.json` or `.eds` content |
| `schema_import` | Replace the schema with `.eds` or `.json` content (requires `confirm: true`) |

The tools apply the same rules as the editor: only types allowed under the parent, the
maximum number of children, and a `Leiding` only inside a `Kring`. Types and property
names are Dutch, as in the app. `schema_validate` is an aid, not a replacement for an
AREI inspection.

Example prompt:

> Open `~/schemas/woning.eds`, add a circuit "K" below the main board with 6 sockets
> and 2 light points, run the checks, show me the drawing and save it.

**WebMCP in the browser** is experimental. Use a recent Chromium with
`chrome://flags/#enable-webmcp-testing` enabled and serve the app from a secure
context (`https://` or local development). Browsers without WebMCP work normally;
the tools are just not registered.

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/TimVanOnckelen/eendraadschema.git
cd eendraadschema

# Install dependencies
npm install

# Start development server
npm run dev
```

The application opens at `http://localhost:5173`.

### Building for Production

```bash
npm run build
```

Output is placed in the `dist/` folder.

### Google Drive configuration

Google Drive integration uses Google Identity Services with the narrow
`drive.file` OAuth scope. Browser code needs a public OAuth client ID, never a
client secret.

1. Create or select a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable **Google Drive API**.
3. Configure the OAuth consent screen.
4. Create an **OAuth 2.0 Client ID** of type **Web application**.
5. Add authorized JavaScript origins, for example:
   - `http://localhost:5173`
   - `https://eendraadschema.xeweb.be`
6. Copy `.env.example` to `.env.local` and set:

```bash
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

For a production build, set `VITE_GOOGLE_CLIENT_ID` in the environment of
`npm run build` (or in `.env.production.local`). The client ID is public in the
built browser application.

Files remain in user's Drive. App requests access only to Drive files created
or opened through app.

### Donation button

The app can show a donation button (a heart in the top menu and a card on the
Info/Contact page) that links to an external donation page, such as a
[Stripe Payment Link](https://docs.stripe.com/payment-links) with "customers
choose what to pay". Set the public link when building:

```bash
VITE_DONATION_URL=https://buy.stripe.com/your-link
```

Like `VITE_GOOGLE_CLIENT_ID`, the value is baked into the built application
and therefore public; never put Stripe API keys here. Only `https://` links are
accepted. Without the variable, no donation button is shown.

Besides the buttons, a small dismissible thank-you note asks for support right
after a success moment (a PDF export or an explicit save). To stay unobtrusive
it only appears from the third success moment, at most once every 60 days, not
for a year after the user clicked a donation link, and never again after
"Niet meer tonen". This is tracked in `localStorage` only.

## Technical Stack

| Tool | Purpose |
|---|---|
| React 19 | UI framework |
| TypeScript 5.8 | Type-safe development |
| Vite 6 | Build tool and dev server |
| IndexedDB | Client-side storage |
| jsPDF 4 | PDF generation |
| pako | Compression |

## Versioning

This project uses **[Semantic Versioning](https://semver.org/)** (`MAJOR.MINOR.PATCH`) driven automatically by [semantic-release](https://semantic-release.gitbook.io/semantic-release/). Releases are created when commits land on `master` — no manual version bumps needed.

The version bump is determined by commit message prefixes:

| Prefix | Example | Result |
|---|---|---|
| `fix:` | `fix: correct voltage label on diagram` | Patch (`1.0.1`) |
| `feat:` | `feat: add zoom to fit button` | Minor (`1.1.0`) |
| `feat!:` or `BREAKING CHANGE:` | `feat!: redesign file format` | Major (`2.0.0`) |

Prefixes like `docs:`, `chore:`, `refactor:`, `style:`, and `test:` do not trigger a release.

## Contributing

Contributions are welcome! Please follow these steps:

1. Open an issue first for any non-trivial change to align on the approach
2. Fork the repository and create a branch from `master`
3. Name your branch descriptively: `feat/zoom-to-fit`, `fix/pdf-export-crash`, etc.
4. Write commits using the [Conventional Commits](https://www.conventionalcommits.org/) format — this is required for the automated release pipeline to work correctly (see [Versioning](#versioning))
5. Open a Pull Request against `master` with a clear description of what changed and why

**Guidelines:**
- Keep pull requests focused — one feature or fix per PR
- Follow the existing TypeScript conventions and component structure
- Test your changes in the browser before opening a PR; CI only verifies the build passes

For contributions to the original vanilla TypeScript version, see [igoethal/eendraadschema](https://github.com/igoethal/eendraadschema).

## License

Licensed under the GNU General Public License v3.0 — see [LICENSE.md](LICENSE.md) for details.

**Copyright:**

- Original eendraadschema: © Ivan Goethals
- This version: © Tim Van Onckelen

## Acknowledgments

This project would not exist without **[Ivan Goethals](https://github.com/igoethal)**, who designed and built the original eendraadschema application. The electrical schema logic, symbol library, and AREI compliance rules all originate from his work.

The original application is available at [igoethal/eendraadschema](https://github.com/igoethal/eendraadschema).

## Support

- [Report bugs](https://github.com/TimVanOnckelen/eendraadschema/issues)
- [Request features](https://github.com/TimVanOnckelen/eendraadschema/issues)
- Questions? Open an issue or start a discussion


## Checks

Run `npm ci`, then `npm test` to build the production bundle.

To test the MCP server against that build:

```bash
cd mcp-server
npm ci
npx playwright install chromium
npm test
```
