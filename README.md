<p align="center"><img src="public/logo.png" width="120" alt="JLn AudAssist logo"></p>

# JLn AudAssist

**Upload. Caption. Target. Publish. Generate Leads.**

An AI-powered marketing and publishing assistant for real estate businesses in Ghana. Marketers upload the videos, flyers and photos they already have, generate platform-ready captions, choose audiences, publish through connected social accounts, and track enquiries.

## Architecture

| Part | Technology | Where it runs |
| --- | --- | --- |
| Web app | React 19, TypeScript, Tailwind, Recharts | GitHub Pages (static) |
| Sign-in | Neon Managed Better Auth | Neon |
| Database | Neon Postgres with row-level security, reached from the browser through the Neon Data API | Neon (Frankfurt) |
| File storage | Neon Object Storage, private bucket `campaign-assets`, signed URLs | Neon |
| Server API | Neon Function `api` (`server/`): uploads, AI, OAuth, publishing queue, lead webhook | Neon |
| AI | Claude (Anthropic API) or Neon AI Gateway | called only from the server |

Secrets (AI key, social tokens, app secrets) never reach the browser. Social access tokens live in `private.social_tokens`, which the Data API does not expose.

## Phase 1 features

- Email sign-up and sign-in
- Dashboard: KPI cards with trends, activity over time with spike detection, insight panel, leads by channel and stage, upcoming posts, recommendations, recent activity
- **Upload & Publish** 8-step workspace: upload, property details, AI captions, platforms, audience, per-platform previews, scheduling, approve and publish
- AI Caption Generator: 6 platforms and 5 styles; edit, regenerate, approve; uses only facts you supply
- Audience Targeting for Ghana, diaspora and international buyers
- Campaign Calendar and Campaign Management (drafts, duplicate, edit, cancel, status and errors)
- Social Media Connections framework using official OAuth for Facebook, Instagram, TikTok, YouTube and LinkedIn
- Publishing queue: status tracking, automatic retries for temporary errors, "manual required" when a platform isn't connected or supported
- Leads & Enquiries: pipeline stages, notes, CSV export, WhatsApp click-to-chat links, website enquiry form with consent
- Analytics & Reports from real records only, plus a weekly report
- AI Marketing Assistant and automation toggles
- Clearly labelled demo data you can load and remove

## Local development

```bash
cp .env.example .env
npm install
npm run dev
```

Server function:

```bash
cd server && npm install && npm run typecheck && npm run build
```

Database schema: `db/schema.sql`.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`:

1. Builds the web app and publishes it to GitHub Pages (Settings → Pages → Source: GitHub Actions).
2. If the repository secret `NEON_API_KEY` is set, builds and deploys the `api` Neon Function.

### Function environment variables

Set once on the function (they persist across code deploys):

| Variable | Purpose |
| --- | --- |
| `PUBLIC_API_URL` | The function's own URL (OAuth redirect URIs) |
| `APP_URL`, `ALLOWED_ORIGINS` | The GitHub Pages URL |
| `CRON_SECRET` | Protects `/cron/publish/<CRON_SECRET>` (called every 5 minutes by a Neon trigger) |
| `ANTHROPIC_API_KEY` | Enables AI captions and the assistant (or use Neon AI Gateway + `AI_GATEWAY_MODEL`) |
| `META_APP_ID`, `META_APP_SECRET` | Facebook Pages and Instagram Professional |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | TikTok |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | YouTube |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | LinkedIn Pages |

Each platform's app also needs the OAuth redirect URI `<PUBLIC_API_URL>/oauth/callback/<platform>` and that platform's review/approval for the publishing permissions.
