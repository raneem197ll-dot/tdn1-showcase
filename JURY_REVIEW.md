# Independent review (self-review — not an external jury)

Scored against the weights you set. These are my own estimates from screenshots and test runs; they are **not** independent measurements. Scores are out of 10 and deliberately conservative.

| Axis (weight) | Score | Evidence / main weakness |
|---|---|---|
| Art direction (15) | 6.5 | Coherent palette and per-chapter colour script; identity is calm and consistent. Still reads as "designed in code", not hand-art-directed. |
| 3D environment (15) | 4.5 | **Weakest axis.** Architecture is procedural: panelled walls, brushed fins, light bars. Many forms are still simple boxes/cylinders; no authored props or licensed PBR assets. This is not Unreal-level and I will not claim it is. |
| Camera (15) | 6.5 | Scripted dolly/crane paths with FOV changes; seamless hand-off into free roam. No true spline editor, and rack focus only on high quality. |
| Lighting & rendering (10) | 5.5 | Bloom, DoF (high), fake volumetric shafts, ACES. No real-time GI or reflections; some glare blobs. |
| Motion design (10) | 6.5 | Four different chapter entrances (iris / rack-focus / flash / rise), word-masked titles. |
| Typography & composition (10) | 7 | Arabic joins fixed, readable subtitles, safe margins. Text is checked against the scene only by screenshots, not automatically. |
| Storytelling (10) | 6 | Eight chapters, evidence tags on every claim. Content comes from the brief only (no document/video was supplied). |
| Interactivity & UX (10) | 7 | Three modes, free roam (W A S D + drag), hotspots, chapter jump, idle-hiding chrome. Touch has drag-look but no on-screen walk stick. |
| Performance & stability (5) | 7 | ~60 fps on Apple M1 / Chromium at high; 0 console errors; 28/28 automated checks. Not tested on other GPUs or browsers. |

## What would move the needle most (not done)
1. Licensed/CC0 PBR textures, HDRI and authored 3D props (needs your approval to download, or your own assets).
2. A real GLB of the exhibit.
3. Real reflections (SSR/planar) and baked GI.
4. Human voice-over and a licensed score.
