# Plot Tree — Story Mindmap App

An infinite-canvas mindmap app for novelists, built with Next.js 16,
React 19, Tailwind CSS 4, shadcn/ui, Zustand and Prisma (SQLite).

Features:
- Multiple mindmaps (create / rename / delete), seeded with your Obsidian
  Canvas structure (46 nodes / 33 edges)
- Infinite canvas: pan (drag background / space-drag), zoom (wheel / pinch),
  draggable nodes
- Plot (P) tree: each Big P has the 5 components — Situation, Desire,
  Conflict, Change, Result — and any component can expand a smaller P
  (same 5 components) endlessly, with hierarchical numbering (1, 1.1,
  1.1.1 ... each digit max 5, max 10 Big Ps)
- Auto re-layout on expand: nodes never overlap, tree stays aligned
- Auto-colored connection lines
- Markdown rich-text editing on every node
- Undo / redo like most apps: Ctrl+Z back, Ctrl+Shift+Z (or Ctrl+Y) forward,
  plus a clickable History panel (clock icon) — click any change to inspect
  exactly what was added / removed / edited, and restore that point with one
  click (last 80 changes kept per session)

## Requirements

- Node.js 20+ (or Bun 1.1+)
- npm / pnpm / yarn (or Bun)

## Setup

```bash
# 1. install dependencies and create your local environment file
npm install        # or: bun install
cp .env.example .env

# 2. create the SQLite database at db/custom.db
npx prisma db push

# 3. start the dev server
npm run dev
```

Open http://localhost:3000

## Production build

```bash
npm run build
npm start          # serves .next/standalone (requires bun; or use node .next/standalone/server.js)
```

## Project structure

```
src/
  app/
    page.tsx                  # entry — renders the story app
    api/mindmaps/...          # REST API for saving mindmaps (Prisma)
    globals.css               # Tailwind + theme
  components/story/
    HomeView.tsx              # mindmap list / landing
    EditorView.tsx            # editor shell (top bar + canvas + inspector)
    Canvas.tsx                # infinite canvas: pan/zoom/drag + auto layout
    StoryNodeCard.tsx         # node card on canvas (expand, colors, badge)
    Inspector.tsx             # side panel: markdown editor for selected node
    TopBar.tsx                # toolbar: save, add P, import, export...
    RulesSheet.tsx            # storytelling rules reference sheet
  lib/story/
    types.ts                  # node/edge/mindmap types
    tree.ts                   # P-tree logic (numbering, expand, max 10)
    rules.ts                  # Plot rules constants (5 components)
    layout.ts                 # tree auto-layout engine (no overlap)
    store.ts                  # Zustand store (undo/redo, actions)
    seed.ts                   # seed data from your Obsidian Canvas JSON
    richtext.tsx              # markdown editor & renderer
    api helpers via src/lib/db.ts (Prisma client)
prisma/schema.prisma          # Mindmap model (id, name, data JSON)
.env                          # DATABASE_URL=file:./db/custom.db
```

## Data

- Mindmaps are stored in SQLite at `db/custom.db` (auto-created).
- The API endpoints: `GET/POST /api/mindmaps`, `GET/PUT/DELETE /api/mindmaps/[id]`.
