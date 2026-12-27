# thiagopivatto.com

Personal site for **Thiago Pivatto**, Senior QA Engineer. Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS v4, next-intl (EN / PT-BR / ES), dark/light themes, Resend + Turnstile contact flow, and CI quality gates.

## Quick start

```powershell
# From PowerShell (not CMD). Scripts auto-fix UNC via pushd — you can also:
#   Set-Location P:\
npm install
Copy-Item .env.example .env.local   # fill locally only — never commit
npm run dev                         # development
npm run preview                     # production: build + start
```

If you see `mkdir 'C:\Windows\.next'`, the shell is still on a UNC path without the wrapper — pull latest and use `npm run preview` (it calls `scripts/win-cwd.mjs`), or run:

```powershell
Set-Location P:\
npm run preview
```

(`cd /d P:\` is CMD-only and fails in PowerShell.)

`.env`, `.env.local` and `.env.*` are gitignored (only `.env.example` is committed). Secrets live in Vercel / your machine — never in git.

Scripts: `dev`, `build`, `start`, `preview`, `lint`, `typecheck`, `test`, `test:e2e`, `test:visual`, `test:a11y`, `sync:profile`, `sync:linkedin`, `sync:linkedin:pdf`, `fetch:logos`, `fetch:github`.

## Content source of truth

All profile facts live in `content/profile.json` (zod-validated at build time). UI strings live in `content/i18n/{en,pt-br,es}.json`. Components never hardcode profile copy.

Allowed quantitative claims only: `9+`, `~100M`, `300+`, `10+`, `30+`, `~2h → ~30 min`, `200+`. Guard tests fail the build on forbidden metrics, titles, phone numbers, or mis-tiered skills.

## Downloadable CV

Exactly one CV is served: [`public/cv/Thiago_Pivatto_Senior_QA_Engineer.pdf`](public/cv/Thiago_Pivatto_Senior_QA_Engineer.pdf). Replace that file to update every “Download CV” button. No Google Drive links.

## Automatic profile sync

`.github/workflows/sync-profile.yml` runs daily at 09:00 UTC and can also be started manually. It reads the public LinkedIn profile and the GitHub API.

- LinkedIn: experience, education, certifications, languages, and skills that are publicly visible. Summary, highlights, featured companies, case studies, and contact details remain manual.
- GitHub: existing featured projects plus public, non-fork repositories tagged with the `portfolio` topic. Academic projects remain manual.
- `npm run sync:profile` performs a dry run and prints a report without changing files.
- `npm run sync:profile -- --write` saves validated changes. The first saved run records a baseline and preserves curated content for existing items; later runs apply changes detected in the source. Add `--overwrite-existing` to apply the current LinkedIn values to existing items immediately.
- Missing or hidden items are never deleted. If one source fails, its previous content is preserved.

Publishing is disabled until the repository variable `PROFILE_SYNC_PUBLISH` is set to `true`. First, make sure experience is visible in LinkedIn's public profile settings, run the workflow manually as a dry run, and review its summary. Then enable the variable. The workflow runs checks and opens a pull request for content changes. Merging the pull request triggers the Vercel deployment.

Optional translation: set `DEEPL_API_KEY` to translate new or changed text into English, Portuguese, and Spanish. Without it, new text is displayed in its original language.

LinkedIn may hide public profile details or block automated requests. Automated collection may conflict with LinkedIn's terms.

## LinkedIn sync (semi-automatic)

LinkedIn’s API does **not** expose a full personal profile to individuals. Scraping violates LinkedIn’s User Agreement.

1. LinkedIn → Settings → Data privacy → **Get a copy of your data** (profile, positions, skills, …).
2. Extract the ZIP into `linkedin-export/` (git-ignored).
3. Run `npm run sync:linkedin`.
4. Review the diff report in `content/generated/linkedin-sync-report.md`.
5. Open a PR — never auto-merge.

Fallback: `npm run sync:linkedin:pdf` parses a LinkedIn “Save to PDF” export (best effort; layout can change).

Optional Apify provider (`SYNC_PROVIDER=apify`) is **off by default**, can break at any time, and carries ToS risk. Prefer the official export path.

## LinkedIn export and synchronization controls

LinkedIn masks experience details for logged-out visitors. The official data export provides a reliable alternative without accessing login or verification pages.

1. On LinkedIn, open **Settings & Privacy → Data privacy → Get a copy of your data**. Select the complete archive or the categories for profile, positions, education, skills, and recommendations, then download the ZIP when LinkedIn makes it available.
2. Choose **one** of the following sources:
   - **Local:** place the ZIP or its extracted CSV files in `linkedin-export/`, or set `LINKEDIN_EXPORT_PATH` in `.env.local` to a ZIP, folder, or CSV file. Both `npm run sync:profile` and `npm run sync:linkedin` read this location automatically.
   - **GitHub Actions secret:** run `npm run sync:linkedin:secret -- ./linkedin-export`. This writes a compressed export containing only the supported profile CSV files to `linkedin-export/export-secret.txt`. Store its contents as the repository Actions secret `LINKEDIN_EXPORT_DATA`, for example in PowerShell: `Get-Content -Raw .\linkedin-export\export-secret.txt | gh secret set LINKEDIN_EXPORT_DATA`. GitHub limits each secret to 48 KB. Repeat this step whenever you download a newer export.
   - **Private remote storage:** upload the ZIP or a prepared JSON file to a private GitHub repository. Set the Actions secret `LINKEDIN_EXPORT_URL` to `https://api.github.com/repos/OWNER/PRIVATE_REPO/contents/linkedin-export.zip?ref=main`, and set `LINKEDIN_EXPORT_TOKEN` to a fine-grained GitHub token with read-only **Contents** access to that repository. Other direct HTTPS URLs are also supported; redirects are rejected. Replace the stored file whenever you download a newer export.
3. Run **Sync profile** manually with publishing disabled and review the workflow summary. Then set the repository variable `PROFILE_SYNC_PUBLISH=true` to enable publishing.

The export takes precedence for every section it contains. Public LinkedIn data supplies the remaining sections, including public recommendations. If one source fails, the other continues. Never commit the export or its encoded secret.

Manual imports are dry runs by default:

```powershell
npm run sync:linkedin -- ./linkedin-export
npm run sync:linkedin -- ./linkedin-export --write
npm run sync:linkedin:pdf -- ./linkedin-export/Profile.pdf
npm run sync:linkedin:pdf -- ./linkedin-export/Profile.pdf --write
```

PDF import uses the LinkedIn profile's **More → Save to PDF** file and is best effort.

### Review and publication

Content changes are proposed on the `automation/sync-profile` branch in a pull request. Connect the repository to Vercel to review the preview deployment. In GitHub, enable **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests**. Optionally, set `PROFILE_SYNC_TOKEN` to a fine-grained token with Contents, Pull requests, and Issues write permissions so that the pull request also triggers the normal CI workflow. The automation branch is regenerated on each run; make lasting manual edits on the default branch.

CI status and other GitHub metadata changes, synchronization monitoring, and hiding repositories that became private or unavailable are published directly. All publication still requires `PROFILE_SYNC_PUBLISH=true`.

### Locks, quarantine, and removed items

Add `"lockedFields": ["title", "bullets"]` to a position or other synced item in `content/profile.json` to preserve those fields. Use `["*"]` to lock the entire item. For testimonials, use the root-level field, for example `"lockedFields": ["testimonials.recommendation-james-liddell.text"]`. Privacy changes still hide private GitHub repositories.

Invalid imported items are stored in `content/generated/profile-sync.json` under `quarantine` and retried on subsequent runs. Correct the source data or remove the quarantined entry to discard it. Unknown skills are stored in `pendingSkills`; add a mapping in `scripts/sync/skills.ts` or add the skill manually.

Items absent from a complete export are retained and marked `archived` and `pendingReview`. Items absent from public LinkedIn data are reported. Private or unavailable GitHub repositories mark their projects as `hidden`, which excludes them from the public site.

### Translation and alerts

Set `DEEPL_API_KEY`, `GOOGLE_TRANSLATE_API_KEY`, or `LIBRETRANSLATE_URL` (with optional `LIBRETRANSLATE_API_KEY`) as Actions secrets. Configured providers are tried in that order. Set the repository variable `TRANSLATION_PROVIDER` to `deepl`, `google`, `libretranslate`, or `mymemory` to select one provider. MyMemory is an optional keyless service and is enabled only by selecting it or setting `MYMEMORY_TRANSLATION_ENABLED=true`. Without a provider, original text is retained and translations remain pending.

When publishing is enabled, a source that fails on three distinct days creates or updates a GitHub issue. The issue closes after recovery. Change the threshold with the repository variable `PROFILE_SYNC_ALERT_DAYS`.

## Logos

Committed under `public/logos/{org-id}.*`. Runtime never hotlinks logos. `npm run fetch:logos` fills missing orgs (site icons → monogram SVG fallback) for sync PRs.

## Email setup (Cloudflare DNS + Resend)

Domain DNS is on Cloudflare today.

### Receiving (`contact@thiagopivatto.com`)

1. Cloudflare → Email → Email Routing → enable for `thiagopivatto.com`.
2. Let Cloudflare add MX + SPF TXT.
3. Verify destination `thiago.pivatto@outlook.com` (forwarding only — never shown in the UI).
4. Create custom address `contact@thiagopivatto.com` → that destination.

### Sending (Resend subdomain)

1. In Resend, add `send.thiagopivatto.com` (subdomain avoids clashing with Email Routing MX on the apex).
2. Add Resend’s DKIM TXT, SPF TXT, and bounce MX as **DNS-only** (grey cloud) in Cloudflare.
3. Wait for verification; add DMARC at `_dmarc.thiagopivatto.com` starting with `p=none`.
4. Set Vercel env vars from `.env.example`: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, Turnstile keys, Upstash Redis.

## Security

- `.env*` is gitignored except `.env.example`.
- `.env.local` was removed from the working tree **and rewritten out of git history** (force-pushed). **Rotate every key that file ever contained** (Resend, and any others).
- Security headers include CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, `frame-ancestors 'none'`.

## Quality

- Vitest: schema, guards, contrast matrix.
- Playwright + axe: e2e / a11y.
- `/quality` renders `public/quality/latest.json` written by CI.

## Deploy

Vercel (app) + Cloudflare (DNS). Prefer Cloudflare SSL **Full (strict)**. Avoid double-caching HTML between Cloudflare and Vercel.

## Content editor

Open `/admin/index.html` to edit the profile and interface translations. Connect with a GitHub fine-grained personal access token limited to this repository, with read and write access to **Contents** and **Pull requests**. The token is kept only in the page's memory. Saving creates a pull request for review. During local development, **Editar cópia local** loads the working files; download the edited JSON files and copy them into `content/`.

## Theme colors

Edit `src/lib/colors.json`. Development and production builds regenerate `src/styles/tokens.css` automatically. You can also run `npm run generate:tokens`.

## Additional checks

- `npm test` works directly from a mapped Windows network drive or a UNC path.
- `npm run test:e2e` runs Chromium, Firefox, WebKit, and mobile browser projects. Install the browsers once with `npx playwright install chromium firefox webkit`.
- `npm run test:visual` compares screenshots. Create or update baselines with `npm run test:visual -- --update-snapshots`. Baselines are specific to the operating system. CI runs these tests on Windows against the existing Windows baselines. To generate Linux baselines, run the **CI** workflow manually with **Generate new visual regression baselines** enabled, download the artifact, and commit the snapshots.
- `npm run build` followed by `npm run lhci` runs Lighthouse against a production server.
- `npm run hooks:install` enables the pre-commit checks for staged files: secret detection, syntax checks, and ESLint.
- CI publishes the actual results from the default branch to `public/quality/latest.json`. If branch protection prevents GitHub Actions from writing to that branch, configure `PROFILE_SYNC_TOKEN` with the required access.
- Dependabot opens weekly pull requests for npm and GitHub Actions updates.

## Monitoring

Server and browser errors are recorded as sanitized logs. Optionally set `MONITORING_ENDPOINT` (and `MONITORING_TOKEN`) or `SENTRY_DSN` to forward errors to an external service.
