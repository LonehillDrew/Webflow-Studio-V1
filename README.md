# Tandem Flow Studio

A browser-based flow chart creator and graph editor built for the Tandem site-map project. Obsidian-dark theme, fully client-side, zero dependencies on CDNs or backends.

## Features

- **Flow chart creator** — add shapes (rect, circle, diamond, hex, ellipse, parallelogram), connect with edges, place text labels, draw freehand annotations
- **Edit / View mode** — toggle between editing and read-only presentation
- **Properties panel** — inspect and edit label, shape, colour, stroke, font, position, size, layer assignment, and per-node markdown notes
- **Layers** — named layers with show/hide, lock/unlock, add/delete/rename
- **Undo / redo** — Ctrl+Z / Ctrl+Y with 50-step history
- **Minimap** — thumbnail overview of your chart
- **Auto-layout** — D3-force powered automatic spacing
- **Export** — PNG, JPEG, PDF, JSON
- **Dashboard** — project listing with create, duplicate, rename, delete, drag-and-drop reorder, JSON import (file picker or drag-drop)
- **Vault** — Obsidian-style note-taking with folders, tags, full-text search, wikilinks `[[Note]]`, callouts `> [!tip]`, highlights `==text==`, task lists
- **Built-in canonical charts** — Old Flow and New Flow (read-only, from source mermaid files)
- **Keyboard shortcuts** — press `?` for full list
- **Responsive** — works on desktop, tablet, and mobile
- **Persistent** — all data in localStorage with JSON export for backup

## Stack

| Component | Technology |
|---|---|
| Rendering | D3.js v7 (force simulation, SVG, zoom) |
| Markdown | Marked.js v18 |
| PDF export | jsPDF 3.0 + html2canvas 1.4 |
| Hosting | GitHub Pages (Static HTML workflow) |
| Storage | Browser localStorage |

All libraries vendored locally — no CDN, no build step.

## Run Locally

```bash
cd tandem-flow-studio
python -m http.server 8000
# or: npx serve .
```

Open `http://127.0.0.1:8000/`

## Deploy to GitHub Pages

1. Create a new repository on GitHub
2. Upload all files to the `main` branch
3. Go to **Settings → Pages → Source** and select **GitHub Actions**
4. The included `.github/workflows/deploy.yml` handles deployment automatically on push

## Keyboard Shortcuts

| Key | Action |
|---|---|
| V | Select tool |
| R | Rectangle |
| C | Circle |
| E | Edge / connect |
| T | Text |
| P | Pen / freehand |
| Del | Delete selected |
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+A | Select all |
| Esc | Deselect |
| ? | Show shortcuts |

## Data Model

Projects are stored in localStorage under `tfs-project-<id>`. Each project contains:

- **objects** — shapes, text labels, freehand annotations
- **edges** — connections between objects with style options
- **layers** — named groups with visibility and lock state
- **viewport** — zoom and pan position

Export as JSON for backup or transfer between browsers.

## Changelog

### v5 (this build)
- Full flow chart creator (shapes, edges, text, freehand)
- Properties panel with per-node markdown notes
- Layers system
- Undo/redo
- Minimap
- Dashboard with drag-and-drop reorder
- Vault with Obsidian-style markdown
- Edit/View mode toggle
- Auto-layout
- Mobile responsive

### v4
- D3-force graph viewer with Obsidian theme
- Colour picker, workspace save, export

### v3
- vis-network based viewer
- Green theme, pinned notes
