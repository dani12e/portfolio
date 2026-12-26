# Gbede Daniel, portfolio

A one-page portfolio with a 3D horse that never stops galloping. Scrolling draws a line across the
screen, and the horse runs through it into the next project.

Built with React, TypeScript, Vite and three.js.

## Run it

You need Node 22 or newer.

```sh
npm install
npm run dev      # local site, updates as you edit
npm run build    # type-check and build into dist/
npm test         # tests for the scroll timeline
npm run lint
```

## Change it

- **Text, links and projects:** `src/data/portfolio.ts`. Each entry is one full-screen panel. To add
  a project, add an entry and pick the 3D world it runs through. Order in the file is order on the page.
- **CV:** replace `public/gbede-daniel-cv.pdf`.
- **Layout and type:** `src/index.css`.
- **3D worlds:** one file each in `src/scene/worlds`.

## How it fits together

| Folder           | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `src/data`       | Everything the site says, typed                                     |
| `src/components` | The panels, as plain React components                               |
| `src/hooks`      | `useHorseStage` loads the 3D scene and ties it to React             |
| `src/scene`      | The stage: scroll timeline, text motion, horse, light, worlds, GLSL |

React owns the text and the state. The stage owns whatever changes on every frame, so React never
re-renders while the page scrolls. three.js loads on demand, after the text is on screen.

If a visitor prefers reduced motion, the horse stands still until they turn the animation on. If the
browser has no WebGL, the text still reads as a normal page.

`three` is pinned to one version because `src/scene/materials.ts` replaces one of its shadow
functions. Check the shadows if you upgrade it.

## Put it online

`netlify.toml` has the settings. Connect the repository on Netlify and it builds by itself, or run
`npm run build` and drag the `dist` folder onto the site's Deploys page.

## Credits

- Horse: adapted from the model by mirada for "3 Dreams of Black" (ro.me), Apache License 2.0
- Light probes: Poly Haven, CC0
- Typeface: Archivo, SIL Open Font License
