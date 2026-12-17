# Careline · Patients Management System

A clinic directory for two roles. Both can search, sort and inspect records. Administrators can also create, edit and soft-delete patients. The seed uses fictional data. Use this environment for evaluation only.

## Run with Docker

From an existing checkout, run the last command below. For a new checkout, replace the source with the local repository path or Git URL. Docker Desktop or Docker Engine with Compose v2 is sufficient. No host Node installation or environment file is required.

```sh
git clone https://github.com/iampanthera/careline.git careline
cd careline
docker compose up --build
```

Open [Careline](http://localhost:3000) and choose a demo account to fill the form, then sign in. The [API health check](http://localhost:3001/health) also queries PostgreSQL.

| Account | Email             | Password    | Access         |
| ------- | ----------------- | ----------- | -------------- |
| Admin   | `admin@clinic.io` | `Admin123!` | Read and write |
| Viewer  | `user@clinic.io`  | `User123!`  | Read only      |

Compose starts PostgreSQL 16, waits for readiness, then runs committed Prisma migrations and seeds two accounts and 25 patients. The web service waits for the API health check. The seed uses stable patient IDs and skips existing rows, so restarting preserves edits and deletions. Stop with `docker compose down`. The named volume persists.

If port 5432 is occupied, put `DB_PORT=5433` in a root `.env`. Containers still talk to `db:5432`. If port 3000 is busy, set `WEB_PORT=3100` in the same file and open [the alternate login page](http://127.0.0.1:3100/login). `API_PORT` controls the host port for direct API calls. The first build needs access to Docker Hub, Debian, npm and Prisma. If a registry times out after a successful build, use `docker compose up --pull never --no-build` to reuse local images.

## Develop locally

Use Node 22.13+ and npm. Run commands from the root. If the full stack is running, stop its web and API services before using their ports locally.

```sh
docker compose stop api web
docker compose up -d --wait db
npm ci
cp -n apps/api/.env.example apps/api/.env
npm run generate
npm run migrate -w @clinic/api
npm run seed -w @clinic/api
npm run dev -w @clinic/api
```

In a second terminal run `npm run dev -w @clinic/web`. The web server uses `http://127.0.0.1:3001` unless `API_URL` is set. If you change the database host port or set `POSTGRES_PASSWORD` in your shell or root `.env`, update `DATABASE_URL` in `apps/api/.env` accordingly before running migrations. Use a URL-safe password and a dedicated development database. The PostgreSQL image applies its initial password when creating the volume.

## Verify

The [CI workflow](.github/workflows/ci.yml) runs the checks on pushes and pull requests. It builds both production containers, runs API tests against PostgreSQL and checks the UI in Chromium.

Run the following with Node installed and the Compose stack running. Use a fresh demo dataset for browser tests. The tests use both roles, rely on the seeded Olivia Adams and Aisha Wilson records, and create and soft-delete patients with unique test emails.

```sh
npm ci
npm run generate
npm run lint
npm run format:check
npm run typecheck
npm run build
npm test
npm run test:integration
npx playwright install chromium --only-shell
npm run test:e2e
```

- Jest covers configuration, auth, roles, simulated outages, query construction and write errors. Vitest and React Testing Library cover validation, role visibility, conflicting drafts, malformed responses, stale details and optimistic rollback.
- Supertest runs the Nest app against a new UUID-named PostgreSQL schema, applies migrations, then drops only that schema. The tests cover role and permission changes with existing tokens, two simultaneous writes to the same patient version and tied records on different pages. The default is the local Compose database. Set `TEST_DATABASE_URL` to use a separate test database with schema creation rights.
- Playwright uses `http://127.0.0.1:3000` by default and respects `WEB_PORT` in the root `.env`. Override `BASE_URL` for another address or set `PW_CHANNEL=chrome` in the root `.env` to use installed Chrome and skip the Chromium download. The suite bypasses random delays, exercises failures deterministically, checks keyboard focus, and runs axe at 375, 768 and 1440 pixels. Automated scans cover the tested states and should be complemented with screen reader and zoom checks.

## Request flow and design decisions

```text
Browser → Next.js App Router → NestJS → Prisma → PostgreSQL 16
           HttpOnly cookie      verified bearer JWT
           TanStack Query       guards → DTOs → services
```

Nest creates one [Prisma client](apps/api/src/database/database.module.ts) per app instance and disconnects it on shutdown. The [configuration factory](apps/api/src/config.ts) validates settings at startup and supplies the JWT module, auth service and chaos interceptor. Controllers handle HTTP, DTOs validate input, and services own data operations. The [patient query helpers](apps/api/src/patients/patient.query.ts) define the public fields, write mapping, filters and ordering.

1. **Identity.** [AuthService](apps/api/src/auth/auth.service.ts) checks bcrypt credentials and signs a short-lived JWT with subject, email and role. The [Next.js route handler](apps/web/src/app/api/%5B...path%5D/route.ts) limits upstream paths, keeps the token in an HttpOnly SameSite cookie, and requires a custom header for writes. This adds a hop and keeps the token out of browser JavaScript. Nest verifies the signature and expiry for the protected page’s session lookup and again on each API call. Expiry and early 401s both clear the session and redirect. Manual logout redirects only after the Next.js server confirms cookie removal. If the request fails, a persistent warning asks the user to retry. An issued token remains valid until expiry.
2. **Authorization.** [Global guards](apps/api/src/auth/access.ts) require identity by default. Only health and login are public. After verifying the JWT, Nest uses the signed account ID to load the current account and role policy from PostgreSQL. Each patient write declares a required action. This costs a database lookup on every protected request and lets role and grant changes take effect on the next request, including for existing tokens. Both roles share one clinic directory. Staff accounts have no per-patient ownership in this model. A multi-clinic version would need tenant constraints on every data operation.
3. **Reads.** [PatientsService](apps/api/src/patients/patients.service.ts) filters active records and sorts by an allowlisted field plus ID for deterministic ties. The page and count share a repeatable-read transaction. Numbered pages support direct jumps. Deep offsets and substring search can become expensive. Measure query plans before moving to cursor pagination or adding trigram indexes.
4. **Writes.** The API normalizes email before PostgreSQL enforces uniqueness, including archived records. A duplicate returns 409 even when requests race. Updates and soft deletes check active status and the supplied version, then increment the version in the same database operation. A stale version returns 412. Missing or archived IDs return 404. Birthdays use PostgreSQL DATE and UTC calendar formatting. Phone formatting is normalized for storage and search.
5. **Browser state.** The [filter hook](apps/web/src/features/patients/use-patient-filters.ts) merges a search after 300 ms with the current URL, including intervening sort changes. Back and Forward cancel a pending search. Each filter combination has a separate [query key](apps/web/src/features/patients/queries.ts). Zod checks responses before caching. React Hook Form keeps drafts separate from server data.
6. **Failures.** The [mutation hook](apps/web/src/features/patients/use-patient-mutation.ts) snapshots the visible page, updates it immediately and rolls back on failure. A successful write replaces the draft with the saved record before refreshing order and totals. If a detail refresh fails, the drawer labels saved data as stale and disables editing. A failed save retains the draft unless authorization has been withdrawn. Offline users can cancel or reconnect and submit explicitly.
7. **Resilience.** The web server limits upstream patient requests to 12 seconds. Transient list and detail query failures retry once. Writes never retry automatically because a lost response can follow a successful commit. The API currently depends on one database. A circuit breaker would need a measured failure threshold and a recovery strategy. Revisit it if a separate downstream service starts causing cascading failures.

### Changing permissions

PostgreSQL stores one [RolePolicy](apps/api/prisma/schema.prisma) per role. The [migration](apps/api/prisma/migrations/20261217010000_role_policy/migration.sql) grants Admin all three write actions and Viewer none. Seeding never resets these grants. Both roles can read the patient directory.

To change permissions for an existing role, update its row through an authorized database connection. For example, on a disposable demo database the following SQL removes Delete from all Admin accounts.

```sql
UPDATE "RolePolicy"
SET "permissions" = array_remove("permissions", 'patients.delete')
WHERE "role" = 'ADMIN'
RETURNING "permissions";
```

Restore the demo defaults with `UPDATE "RolePolicy" SET "permissions" = ARRAY['patients.create', 'patients.edit', 'patients.delete'] WHERE "role" = 'ADMIN';`. No rebuild or new login is needed. Adding a new action still requires an API rule, a database constraint update and a UI that understands the action.

The [protected layout](apps/web/src/app/%28protected%29/layout.tsx) passes the permissions from `GET /auth/session` to the [shared permission helpers](apps/web/src/components/permissions.tsx). Open tabs update on reload or **Refresh patients**. If a write returns 403, the UI rolls back the change, closes the dialog and refreshes the session. Unknown actions grant no controls.

- Use `withPermission('patients.edit', Button)` at module scope to create a reusable action. The [same edit button](apps/web/src/features/patients/patient-actions.tsx) works in desktop rows, mobile cards and the details drawer.
- Use `<Can permission="patients.delete">` around a dialog or other conditional content.
- Use `useCanAny('patients.edit', 'patients.delete')` to decide whether a table needs an Actions column.

## REST contract

Call Nest directly at `http://localhost:3001`. Protected endpoints expect `Authorization: Bearer <token>`.

| Endpoint               | Access            | Result                                               |
| ---------------------- | ----------------- | ---------------------------------------------------- |
| `GET /health`          | Public            | Database readiness                                   |
| `POST /auth/login`     | Public            | 200 with `{ token, user: { email, role } }`          |
| `GET /auth/session`    | Signed in         | Verified email, current role, permissions and expiry |
| `GET /patients`        | Signed in         | `{ data, page, limit, total }`                       |
| `GET /patients/:id`    | Signed in         | Patient or 404                                       |
| `POST /patients`       | `patients.create` | 201 or 409                                           |
| `PUT /patients/:id`    | `patients.edit`   | Replaces editable fields, 200, 404, 409 or 412       |
| `DELETE /patients/:id` | `patients.delete` | `{ ok: true }`, 404 or 412                           |

Login takes `email` and `password`. Login and session responses use `admin` and `user`. The API rejects JWTs with uppercase role claims. PostgreSQL stores `ADMIN` and `USER`. The token role describes the user at sign-in. The API looks up the current role for authorization.

Create and update take `firstName`, `lastName`, `email`, `phoneNumber` and `dob` as `YYYY-MM-DD`. Unknown properties, malformed Unicode in names and null characters in names or search terms return 400. JSON bodies larger than 100 KiB return 413.

Each search word must match part of the first name, last name, email or phone. `Olivia Adams`, `Adams Olivia` and `Adams, Olivia` return the same results. A formatted phone number is treated as one sequence of digits. Defaults are `?page=1&limit=10&sortBy=lastName&sortOrder=asc`. Limit is 1–100, sort fields are `lastName`, `dob` and `createdAt`, and order is `asc` or `desc`.

Patient responses include a numeric `version`. Creation, detail and update also return a quoted `ETag`. Send that value unchanged in `If-Match` on PUT and DELETE, for example `If-Match: "2"`. A malformed tag returns 400. The Next.js route requires the header and returns 428 if it is missing. Direct Nest clients may omit it to preserve the original assessment contract. Such writes can overwrite a newer edit.

Errors include `statusCode`, `error`, `message`, `timestamp`, `path` and `requestId`. Match `x-request-id` to `docker compose logs api`. Request logs omit bodies, credentials and query strings. Search terms can still appear in browser history through bookmarkable URLs. Avoid real patient data.

## Walkthrough

- Sign in as Viewer, search for `Olivia Adams`, open a patient with Enter and dismiss with Escape. The HTTP tests also demonstrate that submitting a write directly returns 403.
- As Admin, sort, change page, then use browser Back. Edit a record with another patient’s email to demonstrate a database conflict and retained form values.
- Open the same patient for editing in two Admin tabs. Change the phone in one and the name in the other. Save the phone first. The second save prompts you to **Review latest**. Verify that the newer phone and your draft name are both present before saving again. If both tabs edit the same field, the form shows the saved value alongside the draft.
- The [chaos interceptor](apps/api/src/patients/chaos.interceptor.ts) delays patient requests by 150–450 ms and rejects about 10% with 503 before any write. Use `x-no-chaos: true` for deterministic calls or `CHAOS_ENABLED=false docker compose up -d` for a stable demo.
- Run `JWT_TTL=30s docker compose up -d` and sign in again to demonstrate expiry. The API also accepts `x-short-lived: true` on login, which can only shorten the session to at most five seconds. Restore defaults with `docker compose up -d`.

## What Was Intentionally Scoped Out

Appointments, medical history, registration, refresh tokens, immediate token revocation, multi-tenant access, audit history, cloud deployment and distributed caching are outside this exercise. The in-memory login limiter allows 15 attempts per minute per source IP. When users share the Next.js server’s IP, one user reaching that limit can temporarily block others from signing in, even with valid credentials.

- **Name sorting** uses PostgreSQL’s default collation. Case and accents can affect the order. A clinic with specific language requirements would need a matching collation and index.
- **Error logging** records the request ID and error class for unexpected database failures. Prisma error codes are omitted, which makes it harder to distinguish failures of the same class. Raw error messages can contain patient data and stay out of logs.

The Compose defaults are local demonstration settings. Before handling sensitive records, replace demo secrets and accounts, disable seeding and chaos, require TLS and secure cookies, define access and retention policies, and add audited access, backups, monitoring and a privacy review. `SEED_DEMO=false` skips future seeding and does not remove existing accounts. This project makes no clinical compliance claim.
