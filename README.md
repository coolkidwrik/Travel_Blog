<div align="center">

# 🌏 C.K.Wrik's Travel Blog

**An interactive travel blog built around a hand-made 3D globe.**
Spin the globe, click a country, and read the stories and photos from that trip.

[**Live Site →**](https://ckwrik-travel.vercel.app) &nbsp;·&nbsp; [Portfolio](https://ckwrik.vercel.app) &nbsp;·&nbsp; [LinkedIn](https://www.linkedin.com/in/wrik-sen/)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)
![Sanity](https://img.shields.io/badge/Sanity_CMS-F03E2F?logo=sanity&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on_Vercel-000000?logo=vercel&logoColor=white)
[![CI](https://github.com/coolkidwrik/Travel_Blog/actions/workflows/ci.yml/badge.svg)](https://github.com/coolkidwrik/Travel_Blog/actions/workflows/ci.yml)

<img src="docs/demo.gif" alt="Rotating the 3D globe and clicking countries to open their travel pages" width="720" />

</div>

---

## Why I built it

I'd wanted to build a site like this for a long time, and a trip to Japan over Christmas 2025 finally made me start. I had too many experiences there (and from my other travels) that I wanted to share somewhere better than a camera roll.

On Christmas Day I stayed up until 5 a.m. in my hotel room in Kyoto, building the three.js globe from scratch. I built the globe before anything else, because I wanted it to be the centrepiece of the site and I had to know it actually worked. It took **two weeks** to get right. Only after that did I start on the rest of the website.

## Features

- **Interactive 3D globe.** Countries are rendered from GeoJSON and coloured by status (lived / visited / not yet). You can rotate and zoom with damping, and clicking a country takes you to its page.
- **Micro-state and island-nation markers.** Places like Singapore, Hong Kong and the Maldives are too small to click as polygons, so they get their own selectable markers.
- **Headless CMS.** Trip stories, highlights and photo galleries are written in Sanity Studio, which is embedded in the app at `/admin`. Adding a country needs no code changes.
- **Country pages.** Each country has a featured image hero, a "Trip Details" tab (date, duration, highlights, and a story mixing text and images) and a "Gallery" tab with a lightbox.
- **Progressive image loading.** The lightbox shows a medium-resolution image first, swaps in the high-resolution one once it loads, and preloads the next and previous photos.
- **Animated aurora hero.** A WebGL aurora shader (GLSL, rendered with OGL) slowly cross-fades between colour palettes over the hero photo.
- **SEO.** Per-country metadata comes from CMS content through `generateMetadata`, along with Open Graph and Twitter cards, a dynamic `sitemap.xml` and `robots.txt`.
- **Separate states for missing pages.** A country I haven't visited shows a "Haven't Been Here Yet" page. One I've visited but not written up yet shows "Under Construction".

## The globe: how it works

The globe is built directly on **three.js** through **React Three Fiber**. I didn't use a globe library, because I wanted full control over how it looks and performs.

### From GeoJSON to a sphere

1. Each country's `Polygon` / `MultiPolygon` coordinates (including holes) are triangulated in 2D lng/lat space with `THREE.ShapeUtils.triangulateShape`.
2. Every vertex is then projected onto the sphere with a lat/lng → Cartesian conversion (`latLngToSphere`).
3. The triangles become an indexed `BufferGeometry` for each country, so every country is its own clickable mesh.
4. Borders are collected into a single `LineSegments` geometry, so all of them render in one draw call.

### Making it fast

The hardest part wasn't drawing the globe. It was getting it to run smoothly.

- **Build once.** All the geometry work (triangulation, projection, borders) is wrapped in `useMemo`, so it runs once instead of on every render or selection change.
- **Low poly.** The ocean sphere uses only 24 × 24 segments, and the country polygons stay coarse.
- **Client-only, lazy-loaded.** The canvas is loaded with `next/dynamic` and `ssr: false`, so the server-rendered page stays light.

### Fixing the clipping with layers

Going low poly caused a new problem. The flat triangles of the ocean and the country polygons don't follow the same curve, so they intersect and flicker (z-fighting and clipping). I fixed it by giving each layer its **own radius from the centre of the globe**:

| Layer | Radius | Notes |
|---|---|---|
| Ocean | `0.96` | Semi-transparent, `depthWrite: false` |
| Country polygons | `1.01` | One mesh per country, clickable |
| Borders | `1.02` | Single `LineSegments`, raycasting disabled so clicks pass through |
| Micro-states | `1.03` | Ringed circular markers |
| Island nations | `1.035` | Soft "blob" with a glow halo |

Explicit `renderOrder` values back up the layering. As a bonus, the gaps give the globe a subtle layered, almost embossed look that I ended up really liking.

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) |
| 3D / graphics | three.js, React Three Fiber, Drei (`OrbitControls`), OGL + custom GLSL shaders |
| CMS | Sanity v5 (embedded Studio), GROQ, `next-sanity`, `@sanity/image-url` |
| Styling | Tailwind CSS v4 |
| Images | `next/image` with the Sanity CDN, WebP assets |
| Tooling | ESLint 9 (`eslint-config-next`), Turbopack (`raw-loader` rule for `.glsl` files) |
| CI | GitHub Actions (lint → type check → build on every push and PR) |
| Hosting | Vercel |

## Architecture

```mermaid
flowchart LR
    Editor([Me, in Sanity Studio /admin]) -->|writes content| Sanity[(Sanity Content Lake)]
    Sanity -->|GROQ queries| Server[Next.js Server Components]
    Server -->|metadata + HTML| Browser
    Browser -->|lazy-loads| Globe[R3F Globe - client only]
    Globe -->|click country| Router[/country/:iso/]
    Router --> Server
    Sanity -.->|image CDN| Browser
```

- **Server Components** fetch country data from Sanity and build each page's SEO metadata.
- **Client Components** are used only where interaction is needed: the globe, tabs, lightbox and aurora.
- **Content model:** one `country` document type with an ISO-3166 alpha-3 code, a status, a featured image, trip details (a story made of text and image blocks), and a gallery where alt text is required.

## Project structure

```
├── app/
│   ├── layout.tsx              # Root layout, global SEO metadata
│   ├── page.tsx                # Home page
│   ├── country/[iso]/          # Dynamic country pages + not-found
│   ├── admin/[[...tool]]/      # Embedded Sanity Studio
│   ├── sitemap.ts              # Sitemap generated from CMS data
│   └── robots.ts
├── components/
│   ├── globe/                  # three.js globe
│   │   ├── Globe.tsx           #   GeoJSON → sphere meshes, borders, markers
│   │   ├── GlobeComponent.tsx  #   Canvas, camera, controls, overlays
│   │   ├── GlobeClient.tsx     #   Client-only dynamic import
│   │   ├── MicroStateMarker.tsx
│   │   ├── IslandBlobMarker.tsx
│   │   ├── StarField.tsx
│   │   ├── utils.ts            #   lat/lng → sphere projection, colouring
│   │   ├── constants.ts        #   Colours, micro-state & island coordinates
│   │   └── world.geo.json
│   ├── aurora/                 # WebGL aurora + GLSL shaders
│   ├── country/                # Tabs, trip story, gallery + lightbox
│   ├── home/                   # Hero, About + globe section
│   └── layout/                 # Header, footer
├── lib/sanity/                 # Sanity client + GROQ queries
├── sanity/schemaTypes/         # CMS content schema
├── data/countries.ts           # Data access layer + visited/lived lists
├── types/glsl.d.ts             # Module typing for .glsl imports
├── .github/workflows/ci.yml    # CI pipeline (lint, type check, build)
├── .nvmrc                      # Node version shared by local dev and CI
└── sanity.config.ts            # Studio config (served at /admin)
```

## Running locally

**Prerequisites:** Node.js 22 (see `.nvmrc`) and a Sanity project.

```bash
git clone https://github.com/coolkidwrik/Travel_Blog.git
cd Travel_Blog
npm install
```

Create a `.env.local` file:

```bash
NEXT_PUBLIC_SANITY_PROJECT_ID=your_project_id
NEXT_PUBLIC_SANITY_DATASET=production
```

```bash
npm run dev        # http://localhost:3000  (Studio at /admin)
npm run lint       # ESLint
npm run typecheck  # TypeScript, no emit
npm run build      # production build
```

Run `nvm use` to switch to the Node version in `.nvmrc`.

## Continuous integration

Every push and pull request to `main` or `dev` runs a GitHub Actions workflow ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) that has to pass before changes are merged:

| Step | Command | What it catches |
|---|---|---|
| Install | `npm ci` | Lockfile drift; installs exactly what `package-lock.json` specifies |
| Lint | `npm run lint` | ESLint with Next.js Core Web Vitals and React Compiler rules (impure renders, unsafe mutations, accessibility issues) |
| Type check | `npm run typecheck` | TypeScript errors in strict mode, including typed Sanity query results |
| Build | `npm run build` | Anything that breaks a production build, including static generation of country pages from live Sanity data |

Details:

- **Same Node version everywhere:** CI reads `.nvmrc`, so it runs the same Node version as local development.
- **Fast feedback:** npm dependencies and the Next.js build cache are cached between runs, and a newer push cancels any run still in progress for the same branch.
- **Least privilege:** the workflow only has read access to the repo.
- **Configuration:** the Sanity project ID comes from a GitHub Actions repository variable (`NEXT_PUBLIC_SANITY_PROJECT_ID`, plus optionally `NEXT_PUBLIC_SANITY_DATASET`), matching how the environment is set up on Vercel.

Vercel still handles deployment. CI's job is to make sure nothing broken reaches `main`.

## Adding a new country

1. Open `/admin` and create a **Country** document using its ISO alpha-3 code (e.g. `JPN`).
2. Add a tagline, featured image, trip details, story blocks and gallery photos.
3. Make sure the code is in `LIVED_COUNTRIES` or `VISITED_COUNTRIES` in `data/countries.ts` so the globe colours it.

## Roadmap

- [ ] Accessible country list alongside the globe (keyboard / screen-reader navigation)
- [ ] Hover tooltips and a fly-to camera animation on the globe
- [ ] Generated types for GROQ queries with Sanity TypeGen
- [ ] Rich text trip stories with Portable Text

## Credits

- **Country boundaries:** [Natural Earth](https://www.naturalearthdata.com/), 1:110m Admin 0 – Countries (public domain)
- **Aurora shader:** adapted from [React Bits](https://reactbits.dev/backgrounds/aurora)

## Contact

**Wrik Sen** · [Portfolio](https://ckwrik.vercel.app) · [LinkedIn](https://www.linkedin.com/in/wrik-sen/) · [GitHub](https://github.com/coolkidwrik)