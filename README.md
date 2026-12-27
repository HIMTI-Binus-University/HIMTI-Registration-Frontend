# HIMTI Registration

The website where students, lecturers and other people join HIMTI BINUS. They sign
in with Google, fill in the membership form, and then use a dashboard for their
membership, profile, event registrations and tickets.

| | Address | Updated by |
| --- | --- | --- |
| Live site | https://registration.himtibinus.or.id | pushing to `main` |
| Test site | https://dev-registration.himtibinus.or.id | pushing to `dev` |

## What it does

| Feature | Page | Who can open it |
| --- | --- | --- |
| Home and sign-in | `/`, `/login` | Everyone |
| Sign up as a member | `/register` | Signed in, sign-up not finished |
| Dashboard: membership and member links | `/dashboard` | Signed in, sign-up finished |
| Renew membership for a new period | `/reregister` | Finished members, while renewal is open |
| Edit profile | `/profile/edit` | Signed in |
| Browse events and event groups | `/events`, `/events/:eventId`, `/event-groups/:eventGroupId` | Everyone |
| Register for an event | `/events/:eventId/register` | Signed in |
| Follow an event registration, including payment | `/registrations/:registrationId` | Signed in |
| Tickets with QR codes | `/tickets`, `/tickets/:ticketId` | Signed in |
| Confirm a BINUS email from the emailed link | `/verify-outlook` | Everyone with a link |

`/auth/callback` and `/auth/error` are where people land after signing in. Any
other address goes back to `/`.

## How it fits together

```text
Browser ── this site (React, static files)
   │
   └── HIMTI-Internal-Backend (accounts, forms, events) ── PostgreSQL
          ├── Google (sign-in)
          └── Resend (BINUS confirmation email)
```

This repository holds only the website. All data and rules live in the
[backend](https://github.com/HIMTI-Binus-University/HIMTI-Internal-Backend),
which Internal Tools (the admin site) and the election site also use. If a change
needs both sides, release the backend first.

| | This site | Backend |
| --- | --- | --- |
| Local | http://localhost:3001 | http://localhost:8000 |
| Test | https://dev-registration.himtibinus.or.id | https://dev-api.himtibinus.or.id |
| Live | https://registration.himtibinus.or.id | https://api.himtibinus.or.id |

**Sign-in belongs to the backend.** It talks to Google and sets a session cookie,
which the browser sends with every request. This site stores no password or
token. The backend accepts requests only from the site addresses in its
`src/config/origins.ts`, so a new address must be added there.

**Sign-up has four steps:** your path (student, lecturer or other, BINUS or not),
about you, your institution, and review. Everyone who picks BINUS must confirm a
BINUS email in the third step. Answers are saved in the browser for 24 hours,
separately for each account, and reach the backend only on submit.

**Unfinished people are routed by the pages, not by the login.** The checks are in
`src/components/auth-guards.tsx`:

- Not signed in: member pages go to `/login`, then back to the page asked for.
- Signed in, sign-up not finished: `/dashboard` and `/reregister` go to
  `/register`. The home page stays open.
- Sign-up finished: `/` and `/register` go to `/dashboard`.
- Internal Tools and the election site can send people here with a `returnTo`
  address. After sign-up, a button takes them back.

## Before you start

- Git
- Node.js 22.22.2, the version in `.nvmrc`, which includes npm. Not needed if you
  only use Docker.
- Optional: Docker with Compose v2
- The [backend](https://github.com/HIMTI-Binus-University/HIMTI-Internal-Backend)
  running at http://localhost:8000. Follow its README first, and turn on the
  development login described in [Signing in locally](#signing-in-locally).

The commands below are for Bash. On Windows, use Git Bash.

## Quick start without Docker

1. Get the code and its packages:

   ```bash
   git clone https://github.com/HIMTI-Binus-University/HIMTI-Registration-Frontend.git
   cd HIMTI-Registration-Frontend
   npm ci
   ```

2. Create your settings. The example values work as they are:

   ```bash
   cp .env.example .env
   ```

3. Start the site:

   ```bash
   npm run dev
   ```

4. Open http://localhost:3001. The home page says "Join once. Show up for more."
   If it says "Your account could not be loaded", the backend is not running.
5. Open http://localhost:3001/login and choose **Development System login**. You
   land on the dashboard.

Edits appear in the browser as you save. Press Ctrl+C to stop.

## Quick start with Docker

1. Get the code and create your settings:

   ```bash
   git clone https://github.com/HIMTI-Binus-University/HIMTI-Registration-Frontend.git
   cd HIMTI-Registration-Frontend
   cp .env.example .env
   ```

2. Start the site:

   ```bash
   docker compose up --build -d
   ```

3. Check it the same way, with steps 4 and 5 above.

```bash
docker compose logs -f              # watch the output, Ctrl+C to leave
docker compose up --build -d -V     # start again after changing packages
docker compose down                 # stop
```

On Windows, edits do not appear by themselves in Docker. See
[Common problems](#common-problems).

## Environment variables

`.env` is for your computer only and is never committed. Nothing in it is secret,
and `VITE_` values are built into the public website, so never put a secret in
one. After a change, start the site again: `npm run dev`, or
`docker compose up --build -d` with Docker (`docker compose restart` keeps the old
values).

| Name | Required | Default | What it does | If it is wrong |
| --- | --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://localhost:8000` | Address of the backend. A trailing `/api` is also accepted | Every page that needs an account says "Your account could not be loaded" |
| `VITE_APP_URL` | No | `http://localhost:3001` | Address of this site, where Google sign-in returns | Google sign-in is refused or returns to the wrong address |
| `FRONTEND_PORT` | No | `3001` | Docker only: the port on your computer | On any other port the page opens, but the backend refuses its requests |

Without `.env`, the defaults are used. Leaving a value empty is not the same: with
`npm run dev`, an empty address stays empty. Remove the line instead.

The test and live sites get their addresses from
`.github/workflows/deploy-vps.yml`, not from `.env`.

## Signing in locally

The fastest way is the **Development System login**, a button on `/login` that
signs you in as a ready-made admin account named System. It needs no Google
account. It is only for a backend on your own computer: never turn it on for a
shared or public one.

In the backend's `.env`, set these. Then start the backend again, with
`docker compose up --build -d` if it runs in Docker:

| Name | Value |
| --- | --- |
| `NODE_ENV` | `development` |
| `ENABLE_DEV_AUTO_LOGIN` | `true` |
| `BETTER_AUTH_SECRET` | Any long random text, for example from `openssl rand -base64 32` |
| `RESEND_API_KEY` | Any made-up text. The backend does not start without one, but only a real key sends email |

The System account is created by the backend's seed. `docker compose up`
runs the seed. Without Docker, run `npm run seed` in the backend folder.

**To see the sign-up form,** note that System has already finished sign-up, so
`/register` sends it to the dashboard. Sign in as System first, then mark its
sign-up as unfinished in your own local database. With the backend in Docker and
its example database settings, run this in the backend folder:

```bash
docker compose exec db psql -U himtiadmin -d himti-internal \
  -c "UPDATE users SET \"registrationCompletedAt\" = NULL WHERE email = 'system@himti.internal'"
```

Open http://localhost:3001/register. Choose a Non-BINUS path to avoid the
confirmation email. Until you submit the form, a new System login is refused. To
undo it without submitting, run `docker compose run --rm seed` in the backend
folder.

**To sign in with Google instead,** the backend needs its own Google sign-in
settings. Its README explains them. A new Google account starts at the sign-up
form.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development site on port 3001 |
| `npm run lint` | Check code rules |
| `npm run typecheck` | Check types |
| `npm test` | Run all tests once |
| `npm run build` | Build the production files into `dist/` |
| `npm run preview` | Serve `dist/` on port 3001 |

There is no database here. Its commands are in the backend.

To try the real production image, with the `nginx.conf` rules for compression,
caching and missing files, stop the development site first, then run:

```bash
docker compose -f docker-compose.prod.yml up --build -d
docker compose -f docker-compose.prod.yml down
```

When the backend's API changes, run these in the backend folder to refresh the
types used here:

```bash
npm run contract:generate
npm run contract:distribute -- <path to this project>/src/generated/openapi.ts
```

## Where things live

| Path | What is there |
| --- | --- |
| `src/config/routes.tsx` | Every page address and who may open it |
| `src/pages/` | One folder per page |
| `src/pages/register/` | The sign-up form, its checks and the saved draft |
| `src/components/` | Shared parts, layouts and the sign-in checks |
| `src/api/` | Requests to the backend, grouped by topic |
| `src/constants/api.ts` | Backend addresses for accounts and membership |
| `src/config/` | Settings and the shared request client |
| `src/utils/`, `src/lib/` | Small helpers |
| `src/generated/openapi.ts` | Types generated by the backend. Do not edit by hand |
| `src/index.css`, `tailwind.config.js` | Colors, fonts and global styles |
| `public/` | Images and icons, served as they are |
| `nginx.conf`, `Dockerfile` | How the site is served in production |

Tests sit next to the code they cover and end in `.test.ts` or `.test.tsx`.

**To add a page,** create a folder in `src/pages/` and add it to
`src/config/routes.tsx`, inside `RequireAuth` if it needs an account. Do not use a
dot in the last part of a page address: the server treats those as files.

**To call another backend address,** add it to the matching `queries.ts` in
`src/api/`.

## Branches and releases

1. Work on a branch and open a pull request into `dev`. Nothing is checked
   automatically on a pull request, so run the lint, type check and tests first.
2. Merging into `dev` updates the test site. Check your change there.
3. Open a pull request from `dev` into `main`. Merging it updates the live site.

Every push to `dev` or `main` starts `.github/workflows/deploy-vps.yml`:

1. Lint, type check and tests run. If any of them fails, the release stops and
   the site stays as it was.
2. A Docker image is built and uploaded to GitHub's image registry (GHCR).
3. The server downloads the image and restarts the site.

Follow it in the repository's **Actions** tab. You can also start it there by
hand with **Run workflow**. The live site can only be released from `main`.

**To undo a release,** revert the change on `main` and push. That releases the
previous code again, after the same checks. Bring the revert into `dev` too, or
the next release will bring the problem back.

The workflow needs these repository secrets: `VPS_HOST`, `VPS_USERNAME`,
`VPS_SSH_KEY`, `GHCR_USERNAME` and `GHCR_TOKEN`. The server's own setup is
kept outside this repository, by the HIMTI team that runs the server.

## Common problems

| What you see | Why, and what to do |
| --- | --- |
| `Port 3001 is already in use` | Another copy of the site is running, often in Docker. Stop it with Ctrl+C or `docker compose down`. Do not switch ports: the backend accepts this site only on 3001 |
| "Your account could not be loaded" | The backend is not running or `VITE_API_BASE_URL` is wrong. Open http://localhost:8000/api/health, which should say `"status":"ok"` |
| The same message, but the backend is healthy | Use `localhost:3001`, not `127.0.0.1:3001` or another port. The backend refuses other addresses. It also refuses everything for up to 10 minutes after 500 requests |
| No **Development System login** button | `ENABLE_DEV_AUTO_LOGIN` is not `true`, or the backend was not started again after the change |
| "Development sign-in failed" | The System account is missing or its sign-up is marked unfinished. Run the backend's seed again |
| "Could not connect to Google sign-in" | The backend has no Google settings. Use the Development System login |
| The sign-up form opens with old answers or on a later step | It restored the draft saved in this browser. Choose **Switch account**, or delete the entries starting with `himti:registration-draft:` in the browser's developer tools under Local Storage, then reload |
| "Registration is closed because no membership period is active" | The backend database has no active period. Run the backend's seed |
| `/reregister` goes back to the dashboard | Renewal is closed, which is the default after seeding, or this account already renewed. An admin opens it in Internal Tools |
| "We could not send the link" for a BINUS email | The backend has no real `RESEND_API_KEY`. Choose a Non-BINUS path locally |
| The confirmation email opens the wrong site | Set `REGISTRATION_FRONTEND_URL` in the backend to this site's address |
| Edits do not appear with Docker on Windows | Windows does not tell the container about file changes. Run `docker compose restart` and reload, or use `npm run dev` without Docker |
| Tests fail with `Test timed out` | The computer is short on memory. Close other programs or run `npm test -- --maxWorkers=2` |
