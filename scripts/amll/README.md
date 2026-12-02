# AMLL document-scroll adapter

The app uses the installed `@applemusic-like-lyrics/core` **0.7.2** DOM engine.
It does not carry a copy of AMLL's renderer, optimizer, timeline or spring library.

`document.patch.json` records the exact upstream code before and after each
integration change. `plugin.ts` checks the package's SHA-256, applies those edits
in memory, and bundles the DOM export through Vite. `node_modules` is unchanged.
An AMLL update fails explicitly until this patch has been reviewed for that
version; do not simply replace the checksum.

The DOM-only entry excludes upstream `bg-render` regions and their Pixi/gl-matrix
imports under that same checksum guard. Export-only tree-shaking is insufficient:
those unused renderers have module-level initializers. The native comparison
entry uses the same DOM-only extraction without applying the document patch,
preserving the upstream DOM implementation for comparison.

## 0.7.2 compatibility audit (2026-12-02)

The patch retains upstream's brightness layers, bounded brightness window, mask
signature cache and rebuild/disposal lifecycle. Brightness is enabled per line,
so line-timed annotations do not acquire a karaoke brightness copy. Line-timed
rows pass an empty word list to the native mask animator instead of returning
early from mask synchronization; this preserves native cache reuse without
adding masks or animations to those rows.

Annotation styling shares one hook. The redundant annotation-order change in
disposal was removed: both annotation nodes are cleared regardless of order.
The patch now has 29 replacement hunks, compared with 30 for 0.6.0. Native
`lineHasRubyWords` and `lineHasRomanWords` flags replace repeated word scans.
The existing emphasis hook preserves the old split-word emphasis condition
(for example, `un` + `signed` in “unemployed”). Outgoing mask progress after an
actual resize and reading-order masks for wrapped emphasis are still required.

Validation includes native layout comparisons, mixed line/word timing, ruby,
annotation order/color, explicit single-word timing, unchanged-mask reuse,
wrapped emphasis, fonts and export blur. A separate comparison against the
patched 0.6.0 engine used three real songs at 320, 600 and 1000px, checking row
positions/heights, document height and emphasized words.

Annotation opacity and unmasked mixed-timing background rows fade for 300ms on
entry and 450ms on exit, matching native brightness layers. Unlike 0.6.0, native
mask-alpha variables no longer animate, so these elements transition `opacity`
directly in `document-player.css`. Native word-mask colors remain fixed. The
annotation regression checks intermediate opacity values in both spring modes.

Run `node --test scripts/amll/*.test.ts scripts/render/*.test.ts` for browser
regressions. `/__amll-port` additionally exercises pause/resume anchoring,
interlude entry/exit and document-end scrolling in the app.

Cloudflare adapter 9 handles the OG renderer's WASM imports itself. The Vite
config does not register the overlapping `sveltekitOG()` / `unwasm` build plugin.
`scripts/og-wasm.ts` selects Satori's official standalone entry and initializes
it with the package's precompiled Yoga module, avoiding runtime WASM compilation
in Workers while keeping the same renderer.
Run `node --test scripts/og-wasm.test.ts` to check SVG rendering with runtime
WASM compilation disabled.

## Optimization audit (2026-09-27)

Measured with `npm run build:fast`, the document-player client chunk decreased
from 373,310 to 84,331 bytes (gzip: 110,339 to 24,271 bytes). No dependency was
removed from the manifest. AMLL remains required for its DOM engine; only the
unused graphics implementation is excluded from this entry. This avoids its
initialization and code retention, but browser heap savings have not been measured.

The layout patch uses focused replacement hunks instead of duplicating the full
upstream method; applying it produces byte-identical code to the previous patch.
Row coordinates reuse AMLL's existing element-to-group WeakMap rather than scan
all groups. No additional cache or listener is created.

Validation: production build, Svelte/type checks, 10 lyric conversion/export
tests, and the `/__amll-port` browser regression page (320 native layout comparisons
plus ruby, playback anchoring, interlude and document-end checks).

Other inspected dependencies are retained: YAML/remark parsing runs at build time
or on the server, BDF parsing runs in its worker, and interactive components already
use lazy loading where appropriate. Splitting validation schemas into another file
did not reduce the client bundle and was not retained. No native API replacement
is proposed; browser audience targets and heap measurements remain unknown.

## Scope

Document scrolling requires changing the native layout's common origin, mounting
and measuring rows outside a fixed viewport, maintaining document content height,
and positioning interlude dots between animated rows. Layout still uses native
viewport coordinates to calculate stagger delays before translating final DOM
positions. The native wheel/touch handlers are detached; its boundary calculator remains
available. The native layout calculator, timeline controller and interlude state
machine are retained. Obsolete 0.5.2 interlude and spring workarounds were removed.
Provider timestamp interpolation and seek detection remain in SyncedLyrics;
native automatic seek detection is disabled to avoid treating provider jitter
as repeated seeks.

The app also fixes the reported ruby/line-timing issues: line timing is determined
before background timestamp normalization; line-timed annotated words use native
ruby DOM without karaoke masks; kana are distributed within the original timed
ruby span. These are rendering fixes, not replacements for AMLL's word renderer.
The remaining masks, word emphasis, springs, grouping, duet, pronunciation,
translation, timeline and background animations remain upstream implementations.
The app displays pronunciation before translation (upstream 0.7.2 places it
after translation), with the same muted color for both annotations.

`src/lib/lyrics/document-player.ts` exposes coordinates.
`src/lib/components/lyrics/SyncedLyrics.svelte` handles document scrolling,
manual-scroll suspension, pause/resume anchoring and bottom spacing.
`src/lib/lyrics/document-player.css` contains the small scoped CSS adjustments.

Source: https://github.com/amll-dev/applemusic-like-lyrics
Original author: SteveXMH and AMLL contributors. Upstream code in the patch is
AGPL-3.0-only, like the app; see the repository `LICENSE`. Modifications dated
2026-09-23. Original implementation was inspected using the installed package's
`dist/amll-core.mjs.map` sourcesContent. See the browser checks above.

Mixed line/word-timed background groups apply mask alpha to their unmasked
line-timed member. Pronunciation margins exclude emphasis glyph padding, and
emphasized CJK/Latin boundaries receive the 1/8-em space lost when native
animation splits the text into atomic spans.

Wrapped emphasis words use `wrapped-mask.ts` to feed their existing glyph spans
to the upstream mask animator in reading order. Their original time interval is
distributed by glyph width, so a second row no longer highlights together with
the first row's left edge. Pronunciation keeps its own full-word mask. Layout,
word data and emphasis motion are unchanged; resizing rebuilds and disposes the
masks through the existing lifecycle. Single-row words retain the native path.

Run `node --test scripts/amll/wrapped-mask.test.ts` to check wrapping and resizing
against the bundled, patched AMLL engine in Chromium.
