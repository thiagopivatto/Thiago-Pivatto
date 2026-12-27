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

Publishing is disabled until the repository variable `PROFILE_SYNC_PUBLISH` is set to `true`. First, make sure experience is visible in LinkedIn's public profile settings, run the workflow manually as a dry run, and review its summary. Then enable the variable. The workflow runs checks before committing changes to the default branch, which triggers the Vercel deployment.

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
