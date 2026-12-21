# TDN-1 — Art Direction (what is actually implemented)

**Premise (one sentence):** a hall built at dusk where a proposed idea is assembled out of light, and you may walk its rooms.

## References actually opened (built-in browser, this session)
| Reference | Taken as a principle (not copied) |
|---|---|
| activetheory.net | One hero object in a large dark void; almost no UI (a small pill); a single continuous journey; light and particles as atmosphere. → one sculpture under one beam, UI recedes when idle, chapters flow without page cuts. |
| bruno-simon.com | The loader *is* the first scene; the world is the menu; you control it directly. → free roam (W A S D / drag) inside the real architecture, entered without a cut. |
| resn.co.nz | Could not be rendered here (stayed black/blank). Used only the screenshot you sent: layered depth, one glowing focal point, tiny UI in the corners. |
| unrealengine.com | **Not opened.** The realism target was taken from your screenshot only. |

## Colour script (one grade per chapter, same identity)
| # | Chapter | Grade | Why |
|---|---|---|---|
| 1 | Genesis | cold graphite, desaturated | waiting, before the idea exists |
| 2 | Reveal | warm gold arrives | the single warm moment in a cold hall |
| 3 | Explore | neutral | honest materials |
| 4 | Flight | daylight, richer | the only exterior; warm against the halls |
| 5 | Institution | steel, sober | responsibility, no drama |
| 6 | Localisation | cool teal | industrial, workshop |
| 7 | Roadmap | dusk gold | horizon, future |
| 8 | Final | warm neutral | resolution |

## Transitions (each chapter is entered differently)
`rise` (first light) · `iris` (aperture opens, ch. 2, 6, 7) · `focus` (rack-focus from heavy blur, ch. 3, 5) · `flash` (gold-white burn into daylight, ch. 4, 8). DoF-based ones fall back to a plain dip on low/medium quality.

## Camera
Scripted dolly/crane paths per chapter with per-shot FOV and easing (GSAP, frame-rate independent). Handover to the visitor: pressing W A S D (or the *Free roam* button) captures the current position and direction, so there is no jump; Esc returns control to the chapter camera from where the visitor stands. Camera never leaves the architecture (collision against the hall footprint).

## Typography
IBM Plex Sans Arabic (300/400/600) + Plex Mono for Latin labels only; Arabic never gets letter-spacing. Chapter titles reveal word by word behind a mask (never letter by letter, to keep Arabic joins). Subtitles 18–22 px, 1.7 leading, ≤ 640 px measure, dark falloff behind them.

## Interface
Chrome fades after 5 s without input; `H` hides it fully (clean presentation mode).

## Sound
Synthesised in the browser (pad per chapter, air, reverb, transition hits). Optional VO files; no human recording exists.
