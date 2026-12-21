# LL2PP — notes for agents

## Bump the version when work ships

`src/version.ts` holds `APP_VERSION`, a hand-maintained integer shown in the footer as `V1`, `V2`, …
Bump it by one in any change that ships to users (anything deployed to Cloudflare). It is how the owner tells at a glance whether a device is running the current build,
so a forgotten bump makes two different builds look identical. It counts shipped builds; it is not
semver, and it is not bumped per commit.

## Update detection is deliberate — don't "simplify" it away

The app has no service worker on purpose. Open tabs learn about new deploys by fetching
`version.json` (written by the `versionFile()` plugin in `vite.config.ts`) when the tab becomes
visible and hourly, and comparing its `build` id with the `__BUILD_ID__` baked into the bundle
(`src/useAppUpdate.ts`). If either side is removed or renamed, the check silently reports
"up to date" forever. The app must never reload by itself: a reload discards uploaded CVs and
extraction results, so it only offers a reload (`src/components/UpdatePrompt.tsx`). Ask the owner
before adding a service worker. The app is installable with a manifest only (`public/manifest.webmanifest`,
linked with `crossorigin="use-credentials"` because it sits behind Cloudflare Access); Chrome and Edge don't
need a service worker for that.

## Hosting, login and data

- The app runs on Cloudflare: a Worker (`worker/`) serves `/api/*`, the React app is static assets.
  Deploy with `npm run deploy` (build, D1 migrations, `wrangler deploy`). GitHub Pages is retired.
- Login is Cloudflare Access ("Cloudflare account members", like the owner's `clearance` app). The
  Worker *also* verifies the Access JWT on every `/api` request (`worker/auth.ts`) and fails closed if
  `ACCESS_AUD` is unset. Never weaken this; `DEV_SKIP_AUTH` belongs only in the local `.dev.vars`.
- The Anthropic API key is a Worker secret (`ANTHROPIC_API_KEY`). It must never be sent to or stored in
  the browser. Claude is called directly (not via OpenRouter), on the owner's choice: fewer parties see CVs.
- Scanned CVs (no text layer, see `hasUsableText` in `src/services/pdfService.ts`) go to Claude as the PDF
  itself (a base64 document block); like CV text it passes through the Worker and is never stored.
- Keep only what's needed: longlists and CV text are never stored. D1/R2 (EU jurisdiction) hold clients
  and logos, and saved searches (individual CVs in batches) with their candidates' extracted data only:
  `worker/searches.ts` whitelists the stored fields, so CV text can't be saved even if a client sends it.
  Searches are deleted with all candidates when the owner finishes them.
- The one exception, on the owner's request: CV files that couldn't be read are kept per search
  (`failed_files` in D1, PDFs in R2 under `failed/<search>/`) so they can be retried without uploading
  again. Each is deleted when a retry succeeds, when removed, when the search is finished, and after 30
  days at the latest (D1 pruning in `worker/searches.ts` plus the R2 lifecycle rule
  `failed-cv-files-30-days`). Don't keep successfully read CVs this way.

## Other notes

- The app always uses the newest active Claude Sonnet, looked up via the Models API, falling back to
  `claude-sonnet-5-5` (`worker/extract.ts`).
- Extra details (location etc.) are a fixed picklist in `src/services/extraDetails.ts`, max 3 per run, not
  saved between loads. Free-text fields were tried and replaced on purpose (too prone to user error); add new
  options to that list instead.
- The slide design (size, backgrounds, every box position) is data, not code: `src/shared/design.ts` holds
  the built-in design (the original template) and validation; the saved design lives in D1 with uploaded
  backgrounds in R2, edited on the DESIGN tab. Read positions from the design (`useDesign()`), never hard-code
  them. The slide size comes from the backgrounds' proportions (4:3 or 16:9); a 16:9 design needs all three
  backgrounds uploaded because the built-in ones are 4:3.
- The team's names (first slide) and the contact person (last slide) are text in the design
  (`firstSlide.names`, `lastSlide.contact`), written as editable text boxes in the styles in
  `src/services/firstSlide.ts` (measured from the original template images). The built-in backgrounds had
  this text baked in; it was painted out, so don't put names back into the images. `normalizeDesign` fills
  these in for designs saved before; an uploaded background may contain names, so those get empty text.
  PptxGenJS reads a margin array as [left, right, bottom, top], not the documented order.
- The decks come out finished: the formatting the owner's old PowerPoint macro (FormatEducationBoxes +
  ApplyTemplate) applied is built in. `slideGenerator.ts` writes bold institution paragraphs and real
  13.5pt degree bullets in Calibri; `pptxFinish.ts` swaps in the company theme (`src/assets/pptx-theme.xml`,
  taken from a macro-processed deck) and sets the degree bullets to Arial. It was verified paragraph by
  paragraph against a deck the macro had processed; keep it that way. Don't reintroduce the `>>>` markers.
- PowerPoint can only shrink overflowing text (normAutofit) itself, when it lays the text out again; the app
  can't compute it (tried, unreliable). So decks carry a hidden custom document property `LL2PP` = `format`
  (`pptxFinish.ts`), and the owner's PowerPoint add-in (`public/addin/`: `LL2PPFormat.bas` + `AppEvents.cls`,
  setup page at `/addin/`, linked in the footer) formats such decks on open and sets it to `formatted`. The
  property name/values must match on both sides. The add-in files must stay ASCII with CRLF (`.gitattributes`)
  because they're imported into the Windows VBA editor. A `.pptm` with embedded macros was rejected: PowerPoint
  has no run-on-open and Office blocks macros in downloaded files.
- Bound CVs: an extraction request carries 1-5 `documents` (text or PDF) for one candidate; several
  documents are combined into one profile (`worker/extract.ts`). The owner binds files in the BIND CVs
  pop-up; name similarity (`src/services/bindSuggestions.ts`) only ever suggests, because two people can
  share a name. Never bind automatically. Failed bound files share a `group_id` and are retried together.
- Usage totals: the Worker counts every Claude response (failed and declined ones are billed too) and,
  when an extraction request carries `searchId`, adds it to that search's totals (`searches.input_tokens`,
  `output_tokens`, `cost_usd`, `cv_reads`). The pages show the same numbers via `UsageSummary`.
- Zips are unzipped in the browser (`src/services/zipService.ts`, JSZip): only the PDFs inside are used and the
  zip is never uploaded. File names fall back from UTF-8 to code page 437 (Windows zips), so Finnish names survive.
- Build output (`dist/`) is not committed.
