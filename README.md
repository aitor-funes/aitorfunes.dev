# aitorfunes.dev

Personal portfolio of Aitor Funes — *Digital Architecture & Systems Development*.
Design direction: **v2 "Inmersivo"** (full-screen hero, floating pill nav, bento project grid, 3-step contact brief, telemetry footer).

## Stack

- [Astro](https://astro.build) 7 + TypeScript (static output)
- MDX content collection for projects (`src/content/proyectos`)
- Self-hosted fonts via Fontsource: Inter (UI) and JetBrains Mono (labels, identifiers), as the brand's typography tokens define — no requests to Google Fonts
- Cloudflare Pages + a Pages Function for the contact form (`functions/api/contact.ts`)

## Develop

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs ./dist
```

To test the contact function locally: `npx wrangler pages dev dist` after a build.

## Structure

```
src/
  site.ts                 # email, response time, links  ← fill the TODOs
  styles/global.css       # brand tokens (colors, type, radii)
  content.config.ts       # project schema
  content/proyectos/{es,en}/*.mdx # one file per project and language (AF-C01 kiosk, AF-C02 local AI, AF-C03 Limpiezas Nova = client work; AF-P03 Bunko3DS = own product; series as in the vault AF_SUBPRODUCTOS)
  components/             # PillNav, Hero, About, Work, Services, Contact, Footer
  pages/                  # index, proyectos/[slug], privacidad, 404
functions/api/contact.ts  # POST /api/contact
public/emblem/af-01.svg   # master emblem AF-01 (no-WebGL fallback, 404)
```

## Brand

Assets come from the AF_BRAND package (Obsidian vault `AF_VAULT/01_Brand_Identity/AF_BRAND`):
- `src/brand/af-01-emblem.svg` and `public/emblem/af-01.svg` — master emblem v1.0, dark + accent. The hero shows it as an exploded view (`src/scene/emblem.ts`): each SVG layer is a thin flat plate (L0 silhouette, L1 chassis, L2 lens + chip, L3 AF), so the drawing stays exact and the depth comes from pulling the plates apart. It assembles on load, opens a little with pointer movement and comes apart when you scroll away. Plate tags show only on wide screens.
- `public/favicon.svg|.ico`, `public/icons/*` — favicon and app icons v1.0.
- `src/components/AFMark.astro` — the brand's own AF letterforms (from the favicon).
- Colours in `src/styles/global.css` follow `AF_tokens_color_v1.0.css`. Accent `#F5B800`: in the brand assets it marks only the chip; never as background or halo.

## The scene

`src/scene/afScene.ts` draws one blueprint floor that the page travels across. Each section id has a camera stop in `ZONES` (centre, angles, zoom, where it sits on screen); props live in `src/scene/props.ts` (terminal, project modules, antenna, circuit route). To add a section: give it an id, add a zone and, if it needs one, a prop.

## Interactive terminal

`src/components/About.astro` is a one-screen terminal: it prints `cat sobre-mi.txt`, and every command clears the screen and prints its short output in the same place (the 3D screen in the scene mirrors it through an `af:terminal` event). Commands live in the `COMMANDS` table (help, whoami, ls proyectos, open <code>, neofetch, date, contacto, servicios, trabajo, clear, cat sobre-mi.txt); `ls`/`open` read the projects collection, so new projects appear automatically.

## Performance & SEO notes

- Fonts: only the latin + latin-ext subsets are shipped; Inter (latin) is preloaded.
- The hero scene (`src/scene/afScene.ts`) renders at full rate only in the hero. Behind content it draws only when the pointer or scroll changes (max ~20 fps), and swaps the glass material for a cheaper one. Its colours come from the `--af-scene-*` / `--af-accent` tokens in `global.css`.
- Scroll blur is disabled on touch devices (fade + slide only).
- `@astrojs/sitemap` generates `sitemap-index.xml`; `public/og.png` is the social preview image; the home page carries `Person` JSON-LD (built from `src/site.ts`).

## Projects

Each card comes from an MDX file. While `placeholder: true`, the card links to the contact form and no case page is built.
To publish a real project, copy `src/content/proyectos/_plantilla.mdx.example`, set `placeholder: false` and write the case study (Problem · Architecture · Decisions · Result · Next step). Optional `client` shows on the card and the case page. Use `<Pipeline steps={[...]} core={i} />` (`src/components/Pipeline.astro`) to draw a system flow; `core` marks the one accent step. The two current case studies have `TODO(Aitor)` comments for photos, hardware details and next steps.

## Shape and accent

- Brand shape: square corners with a 45° chamfer (top-left and bottom-right). Use the `.cut` utility (`global.css`; `.btn` and `.field` have it built in). Size with `--cut`, border colour with `--cut-bd`; use `background-color` (not the `background` shorthand) on chamfered elements so the diagonal border lines survive.
- One accent per view: the main action (submit button) or the identity chip. Selected chips are ink-on-bone; terminal hosts and keys use text colours (the cursor is the active accent). In 3D only the emblem chip and the terminal cursor are yellow; the dish tip turns yellow only while transmitting.

## Share images

`python scripts/make_og.py` (needs `pip install playwright && python -m playwright install chromium`) writes `public/og/<lang>-home.png` and `public/og/<lang>-<slug>.png` from each case's frontmatter. `Base.astro` picks the right one per page. Run it after adding or renaming a project.

## Security headers

`integrations/security-headers.mjs` writes `dist/_headers` (Cloudflare Pages) after every build: CSP with the SHA-256 of each inline script (no `'unsafe-inline'` for scripts; Turnstile allowed), HSTS, nosniff, `frame-ancestors 'none'`, Referrer/Permissions policies and long cache for `/_astro/*`. Tested with the CSP enforced: no violations.

## Contact uplink (3D)

- The contact zone is an uplink station (`makeAntenna` in `src/scene/props.ts`): chamfered plinth, yoke and a solid parabolic dish with the emblem's concentric rings; the feed tip is the only accent (no halo).
- It scans slowly, turns toward the pointer and listens to `af:contact` from the form: a pulse while typing (throttled), a three-pulse burst when the message is sent.

## Themes (dark · light "plano técnico")

- Tokens follow AF_BRAND 4.3 (dark, default) and 4.4 (light) in `src/styles/global.css`; light is `:root[data-theme='light']`.
- An inline script in `Base.astro` sets `data-theme` before the first paint: the visitor's choice (`localStorage['af-theme']`, the only thing the site stores, mentioned in the privacy page) or else the system preference.
- The nav switch toggles it (with a View Transition when available) and fires `af:theme`; the hero rebuilds the WebGL scene, which reads every colour from `--af-scene-*` / `--af-emblem-*` tokens. The emblem uses the brand's light variant (white bone, ink mass, accent chip).
- In light, accent as text uses `--af-accent-text` (#7A5A00) and focus rings use ink, as the brand guide requires. The kiosk illustration keeps a dark device on purpose: it is a physical screen.

## Languages (ES · EN)

- Spanish is the default (no prefix); English lives under `/en` (`/en`, `/en/projects/<slug>`, `/en/privacy`). Astro i18n routing is set in `astro.config.mjs`.
- `src/i18n.ts` holds the routes (`path`, `section`, `routeOf`) and every interface string (`ui.es` / `ui.en`). Components read the language with `getLang(Astro)`.
- Case studies are one MDX per language: `src/content/proyectos/es/<slug>.mdx` and `en/<slug>.mdx` (same slug). The privacy page has both versions in `src/views/PrivacyPage.astro`; the case template is `src/views/CasePage.astro`.
- Client-side text (terminal commands and outputs, form messages) switches on `<html lang>`. The terminal accepts `ls proyectos|projects`, `cat sobre-mi.txt|about.txt`, `contacto|contact`.
- The form sends `lang`; `functions/api/contact.ts` answers errors and the sender's acknowledgement in that language (your notification stays in Spanish, tagged `EN`).
- The nav has an ES · EN switch to the same page in the other language; every page declares `hreflang` alternates and the sitemap includes both.
- To add a project, write both MDX files. A missing translation just means that page isn't built in that language.

## Services ↔ cases and page transitions

- `src/services.ts` lists the service areas and the case studies that prove each one. The home "Lo que puedo resolver" cards link to their case, and each case page lists its services.
- Page transitions use native cross-document View Transitions (`@view-transition` in `global.css`, Chrome/Edge 126+ and Safari 18.2+; other browsers navigate normally). A card's code and title carry `view-transition-name: code-<slug>` / `title-<slug>` and morph into the case header; the nav stays in place. Off under `prefers-reduced-motion`.

## Accessibility

- axe-core reports 0 violations on the home page and both case pages (checked with reduced motion so scroll reveals don't count as low contrast).
- The terminal is reachable by keyboard: focusing its input before the print ends shows the text already printed. It has a visible focus ring and a hidden "Sobre mí" heading.
- Project cards use the visible title (h3) as their accessible name.
- Everything animated respects `prefers-reduced-motion`.

## Deploy (Cloudflare Pages)

1. Push to GitHub (`aitor-funes/aitorfunes.dev`).
2. Cloudflare Pages → Create project → connect the repo. Build command `npm run build`, output `dist`.
3. Add the custom domain `aitorfunes.dev`.
4. Environment variables (see `.env.example`):
   - `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (verified sender domain) — and/or `CONTACT_WEBHOOK_URL` for n8n.
   - `PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` to enable the anti-spam widget.

## Before going live

- [x] Real email in `src/site.ts` (response time still to confirm)
- [x] About text (final copy from Aitor)
- [x] Permission to name the clients: Farmacia Espejo and Limpiezas Nova
- [x] Contact email: the personal address `funesaitor@gmail.com` (no domain mailbox)
- [x] Project codes follow the vault series (AF_SUBPRODUCTOS): `AF-P03` Bunko3DS, `AF-C01…C03` client work
- [ ] Bunko3DS is shown before its launch. To hold it back, add `hidden: true` to both MDX files (es/en): it disappears from the whole site. When 1.0 is public, add `repo:`/`demo:`
- [ ] Read every case once and correct anything that is not exactly how it works (texts were written from your descriptions)
- [ ] Domain `aitorfunes.dev` + Cloudflare Pages (see Deploy)
- [ ] Try it on a real phone: emblem drag, scroll, 3D smoothness; run Lighthouse on mobile

### Optional, when you want them

- **Contact form:** create Resend (and Turnstile) keys, set the variables from `.env.example` and `PUBLIC_CONTACT_FORM=true`. Until then the contact section shows email + Discord, so nothing can fail.
- **Visit stats:** Cloudflare Pages → the project → Metrics → enable Web Analytics (no cookies, the CSP already allows it), then set `PUBLIC_ANALYTICS=true` so the privacy page says so.
- **Proof:** real photos of the kiosk (`src/assets/proyectos/kiosco-farmacia-espejo/`, shown with `<Gallery>`) and one sentence from each client (`<Quote>`).

## Images in case studies

Real screenshots live in `src/assets/proyectos/<slug>/` and go through Astro's image pipeline (WebP, responsive widths, lazy). In MDX: `import shot from '…/assets/…'` and `<Gallery items={[{ src: shot, alt, caption, wide }]} />`. A project with no illustration can set `cover:` + `coverAlt:` in its frontmatter: it becomes the case header image and the card image.

Bunko3DS only uses its public assets (screens, kit image, public cover). Never the personal cover/box with official logos, nor the AI sketches in `99_exploracion/`.

## Roadmap

F1 MVP (this) → F2 case studies → F3 AF-OS terminal layer → F4 WebGL emblem, Begonia mirror, analytics.
