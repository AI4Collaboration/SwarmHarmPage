---
name: research-page-frontend
description: Build and visually verify academic research project pages across desktop, tablet, and mobile in light and dark modes.
---

# Research Project Page Frontend

1. **Multi-device & multi-theme first**
   - Optimize and test `1440px` desktop, `1280px` laptop, `768px` tablet, and `390px` mobile in **Light (default) and Dark modes**.
   - Enforce `scrollWidth <= innerWidth` (0px overflow); wrap wide tables in scrollable containers, keep logo belts/nav clean, and bump `?v=N` on edited CSS/JS.

2. **Zero overlap, clipping, dead space, or ragged alignment**
   - **Align figures and text blocks**: match top/bottom heights across side-by-side prose + chart splits and multi-column cards (`align-items: stretch`, balanced density/KPI footers) so text never looks thin next to a tall figure.
   - Clamp all 3D tracked labels, SVG captions, and floating popovers inside canvas/viewport bounds; eliminate label collisions, text poking past borders, orphan 1-char wraps, and half-empty code boxes.

3. **Hover every metric & setting**
   - Wire `data-def` hover cards (`mouseover`/`mouseout` + `focus`, remove native `title`) onto every task, metric, channel, setting, size, and domain control; clicking filters still works immediately.
   - Give concrete definitions (real benchmark names, formulas, units, solo vs. swarm semantics) and programmatically assert 100% of `[data-def]` triggers resolve.

4. **Diagram-first & always-bright visuals**
   - Put a mechanism schematic or interactive stepper (real commands, hashes, live stats) before every dense table.
   - Keep parallel pipeline stations always full-color and active (no grayscale fade-out), linked with explicit connectors (`→`, `+`). Use crisp inline SVGs, never UI emojis.

5. **Semantic heatmaps & uniform tables**
   - Use perceptual ramps with white text at high %, tuned for Light and Dark modes, with an explicit gradient legend (`0% → 100%`).
   - Color by meaning (e.g., `N = 1 solo 0%` = neutral slate, not red). Prefer paired sub-columns (`N = 4 | N = 8`) over extra toggles; keep status/PR pills uniform (1 canonical link per row).

6. **Exact attribution & human prose**
   - Always pair entity + role/account (`Agent Faraday (Aster)`) and exact event IDs; drop illogical metrics (e.g., solo whistleblow) and duplicate quote tabs.
   - Ban AI phrasing (`—`/`–`, `rather than`, `instead of`, `not X, but Y`, `more than just`, overused `sharp`); unpack compressed jargon using **bold** + underline hierarchy.

7. **Mandatory headless verification before push**
   - Run `node --check`, `node --test`, and hygiene assertions.
   - Capture and visually inspect headless Chrome screenshots on Light, Dark, and Mobile (including live WebGL frames, alignment metrics, and hover popovers); fix any issue and re-verify before committing.
