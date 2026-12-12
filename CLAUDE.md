# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A personal diagramming tool, built with Vite + React 19 + TypeScript + `@xyflow/react` (React Flow). You drag Labels and Boxes from a left-side panel onto a black canvas, connect Boxes with arrows, and save and load flows in localStorage. The owner specifies features one at a time. Ask before adding features or UI that weren't requested.

## Commands

- `npm run dev`: dev server
- `npm run build`: type-check (`tsc -b`) and production build. Use this as the compile check.
- `npm run lint`: **oxlint** (not ESLint). Config is in `.oxlintrc.json`.
- There is no test suite. To verify a change, run build + lint, then check behavior in the browser.

The build prints a `"use no memo"` MODULE_LEVEL_DIRECTIVE warning from `react-compiler-runtime`. It comes from a dependency and is harmless.

## React Flow version gotcha

The installed `@xyflow/react` is **v13**. Most docs and examples online are for v12. Check `node_modules/@xyflow/react/dist/index.d.ts` before using an API. A known difference: dark mode is `forceColorMode="dark"`, not `colorMode`.

## Architecture

**State** lives in `Editor` (`src/App.tsx`) through `useNodesState`/`useEdgesState`. Components inside the provider use `useReactFlow()` (`updateNodeData`, `deleteElements`, `getNodes`, …). `zustand` is installed but not used yet.

**Node types** (`src/diagram/config.ts` is the single source for types, colors and default sizes):
- `label` and `lonebox` → `PlainNode`: no handles, so they can never have edges.
- `box` → `BoxNode`: one handle per side, all `type="source"`. The canvas uses `ConnectionMode.Loose`, so any handle can start or end an edge, and a handle can carry any number of edges.
- Node `data` is `TextData { text, editing?, createdAt? }`.
  - `editing: true` switches `EditableText` into a textarea. New nodes are created with `editing: true`, so they open in edit mode.
  - `createdAt` decides the save key.
- To add a new draggable shape: update `CreatableNodeType` + `NODE_STYLES` (config), the `nodeTypes` map (App), and `ITEMS` (`src/components/SidePanel.tsx`).

**Side panel drag-and-drop** uses custom pointer events, not HTML5 DnD.
- The ghost is sized as `NODE_STYLES` size × current zoom, so the node lands exactly where the ghost was.
- The ghost is portaled to `<body>`. The panel's `transform` would otherwise break `position: fixed`.
- A node is created only if the ghost is released *fully outside* the panel's bounds.
- Non-draggable panel buttons (`save`, `load`) send a `PanelAction` up to App through `onAction`.

**Edges** must always be built with the `arrowEdge()` helper in `App.tsx`. It sets `type: 'arrow'`, `animated: true` (restyled in `index.css` as round dots flowing toward the arrowhead), the stroke and the closed arrowhead.
- `ArrowEdge` (`src/edges/`) draws a right-angled path from `routeOrthogonal()` (`src/edges/routing.ts`) and shows a delete × at the path's midpoint when the edge is selected.
  - `routeOrthogonal()` runs A* on a sparse grid made from the obstacles' inflated edges. The cost is length plus a penalty per bend. Every node is an obstacle, including the edge's own two boxes.
  - The edge reads all nodes through `useNodes()`, so it reroutes live whenever any node moves.
  - Routes are always recalculated and never saved.
  - The router is pure TypeScript with no React, so it can be tested on its own with `node --experimental-strip-types` (import it through a `file:///` URL on Windows).
- `onConnectEnd` handles a connection released anywhere other than a handle:
  - on another box's body → connect to that box
  - on a label, a lonebox or the source box itself → do nothing
  - on empty canvas → create a new box there and connect it
- `sideFacing()` picks the target handle that faces the source.

**Deletion** is only through the red × buttons (`DeleteButton`). Keyboard deletion is turned off on purpose (`deleteKeyCode={null}`). `deleteElements` on a node also removes every edge attached to it. That is the intended behavior.

**Persistence** (`src/diagram/storage.ts`, temporary by design):
- **Key:** each flow is one localStorage entry, keyed `DD-MM-YY` (local time) from the *earliest* node `createdAt`. The same key overwrites.
- **What's saved:** only diagram content. Nodes keep id, type, position, text and createdAt. Edges keep their endpoints and handles. UI state is not saved, and edge styling is reapplied on load through `arrowEdge()`.
- **Listing:** `listPlans()` ignores localStorage keys that don't match the date pattern or don't parse as a plan.
- **Unsaved changes:** `snapshot()` serializes nodes and edges the same way saving does. App keeps `lastSaved` (a ref) updated on every save and load, and compares against it to decide whether to show "Discard unsaved changes?" before a load. An empty field never counts as unsaved.
- **After loading:** `fitView` runs once `useNodesInitialized()` reports the loaded nodes have been measured.

**Modals and messages:** `Modal` is the shared shell (backdrop, Escape and outside-click close). `ConfirmModal` (Yes/No) and `LoadModal` build on it. The toast messages live in App state.

## UI conventions set by the owner

- Black field, gray (`#4a4a4a`) panel, **4px black borders** on buttons, nodes and modals.
- Confirm dialogs: green **Yes** on the left half, red **No** on the right half.
- Panel button labels are exactly as specified, including lowercase `save`.

## Lint rules that bite

oxlint flags `setState` called synchronously inside `useEffect`, and reading `ref.current` during render. Existing code avoids both:
- Mount the editor as a child component with initial state instead of syncing state in an effect.
- Keep drag info in state, not a ref.
