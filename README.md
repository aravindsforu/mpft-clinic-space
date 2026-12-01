# MPFT Clinic Space

A web app for requesting clinical space. Requesters submit requests and track their status; administrators review, accept or reject them, and the requester is emailed the outcome.

Built with ASP.NET Core (.NET 10) Minimal APIs, Entity Framework Core and SQL Server, with a React + TypeScript front end styled with Tailwind CSS.

## What you need

- .NET 10 SDK
- Node.js 20 or later
- SQL Server: a local default instance, LocalDB or Docker all work (see below)

## Run it

```powershell
dotnet tool restore
cd src/clinicspace-web
npm install
npm run build
cd ../..
dotnet run --project src/ClinicSpace.Api
```

Open http://localhost:5264. On first run in Development the app creates the `ClinicSpace` database, applies the EF Core migrations and loads the location data and demo users.

For front-end development with hot reload, run the API as above and, in a second terminal, `npm run dev` in `src/clinicspace-web`, then open http://localhost:5173.

### Database

The connection string is in `src/ClinicSpace.Api/appsettings.json`:

```
Server=.;Database=ClinicSpace;Trusted_Connection=True;TrustServerCertificate=True
```

To use a different server, override it without editing files, for example for LocalDB:

```powershell
$env:ConnectionStrings__ClinicSpace = "Server=(localdb)\MSSQLLocalDB;Database=ClinicSpace;Trusted_Connection=True"
```

Migrations live in `src/ClinicSpace.Api/Data/Migrations`. To apply them by hand instead of at start-up: `dotnet ef database update --project src/ClinicSpace.Api`.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | pat.jones@example.nhs.uk | AdminPass!23 |
| Requester | riley.green@example.nhs.uk | Password123! |
| Requester | alex.evans@example.nhs.uk | Password123! |

All 14 users from the supplied data are loaded (4 admins, 10 requesters). Demo users are only seeded in Development.

### Sample requests for testing

In Development, the first run also loads **8 sample requests** so there is something to look at straight away: four Submitted, two Accepted and two Rejected (with the admin's reason), spread across six requesters and several regions. Booking dates are set relative to today, so they always look current.

- Sign in as **riley.green@example.nhs.uk** to see three of them in **My requests** (one of each status).
- Sign in as **pat.jones@example.nhs.uk** to see all eight, and accept or reject one of the Submitted ones to try the email.

Samples are only added to a database with no requests in it, so they never mix with real data or get added twice. To turn them off, set `Database:SeedSampleRequests` to `false` in `appsettings.Development.json`. To start again from scratch, drop the `ClinicSpace` database and run the app.

## Tests

There are 49 automated tests: 34 for the API and 15 for the React front end.

**API tests** (xUnit), from the repository root:

```powershell
dotnet test
```

34 tests. API tests start the app in memory with `WebApplicationFactory` and each test class uses its own temporary SQL Server database, which is deleted afterwards. Set `CLINICSPACE_TEST_SERVER` to point the tests at a different server.

**Front-end tests** (Vitest and React Testing Library), from `src/clinicspace-web`:

```powershell
npm test
```

15 tests. They render the real React app in a simulated browser (jsdom) with the API replaced by a fake, so they need no server or database. They cover the rules the user sees:

- Submit stays disabled until the terms have been opened **and** the box ticked.
- Sink and clinical couch start as No.
- The Region → Site → Building selects load in order, and changing the region clears the rest.
- Errors appear next to each field, focus moves to the first one, and nothing is sent.
- A complete request is sent with the right values and the confirmation is shown.
- Sign-in errors, and the menu and pages each role can reach.
- Status tags show a word and an icon, not just a colour.

`npm run test:watch` re-runs them as you edit.

## Email

In development, emails are not sent. They are written as `.eml` files to `src/ClinicSpace.Api/App_Data/emails/`; open one in Outlook or any mail client to see exactly what the requester would receive. Setting `Email:Mode` to `Smtp` (with `Email:Smtp:Host` etc.) sends real email instead.

To see it working: sign in as the admin, accept or reject a request, then open the newest file in that folder.

## UI screens

The interface follows the look of the NHS design system: NHS blue header, large touch-friendly form controls, a visible yellow focus outline for keyboard users, and status tags that use an icon and text as well as colour. It uses the Source Sans 3 font and Lucide icons, both bundled with the app.

| Screen | Who | What it does |
|---|---|---|
| Sign in | Everyone | Email and password, with a short explanation of the service |
| My requests | Requester | Their own requests with the status of each |
| New request | Requester | The request form, with Region → Site → Building selects and the terms |
| Terms and conditions | Requester | Placeholder terms; must be opened before a request can be submitted |
| Request details | Both | Every detail of one request; admins also get the decision panel |
| All requests | Administrator | Every request, with search, status filter and sort |

Captured from the running app using the demo accounts above.

**Sign in**

![Sign in page](docs/screenshots/01-sign-in.png)

**Creating a request** (requester)

| New request form | After submitting |
|---|---|
| ![New request form, filled in](docs/screenshots/02-new-request.png) | ![Request submitted confirmation](docs/screenshots/03-request-submitted.png) |

**My requests and statuses** (requester)

![My requests list showing Submitted, Accepted and Rejected requests](docs/screenshots/04-my-requests.png)

**All requests** (administrator)

![Administrator list of all requests with search, status filter and sort](docs/screenshots/05-admin-list.png)

**Reviewing and accepting a request** (administrator)

| Make a decision | After accepting |
|---|---|
| ![Decision panel with a comment](docs/screenshots/06-admin-decision.png) | ![Request accepted and requester emailed](docs/screenshots/07-admin-accepted.png) |

**Email notification** (the `.eml` file written for that decision)

![Acceptance email sent to the requester](docs/screenshots/08-email.png)

## Design diagrams

The main diagrams are below. GitHub draws them from the Mermaid text. The full set, including the sign-in, create-request and decision sequences and the table of who can call each endpoint, is in [docs/02-design-diagrams.md](docs/02-design-diagrams.md).

**Architecture**

```mermaid
flowchart LR
    subgraph Browser
        UI["React + TypeScript<br/>Tailwind CSS"]
    end

    subgraph API["ASP.NET Core API (.NET 10)"]
        direction TB
        EP["Endpoints<br/>/api/auth, /api/requests,<br/>/api/admin, /api/locations"]
        SEC["Security<br/>cookie auth, roles,<br/>CSRF check, rate limit"]
        SVC["Services<br/>RequestService, LocationService,<br/>RequestNotifier"]
        DATA["EF Core<br/>ClinicSpaceDbContext<br/>+ DatabaseSeeder"]
        EP --> SEC
        EP --> SVC
        SVC --> DATA
    end

    DB[("SQL Server<br/>database: ClinicSpace")]
    MAIL["Email<br/>.eml files in App_Data/emails<br/>(or SMTP)"]

    UI -- "fetch /api/... (JSON)<br/>auth cookie + X-XSRF-TOKEN" --> EP
    DATA --> DB
    SVC --> MAIL
```

**Data model** (main columns; the full version is in the docs)

```mermaid
erDiagram
    REGION ||--o{ SITE : has
    SITE ||--o{ BUILDING : has
    BUILDING ||--o{ CLINIC_SPACE_REQUEST : "requested at"
    USER ||--o{ CLINIC_SPACE_REQUEST : raises
    USER |o--o{ CLINIC_SPACE_REQUEST : decides

    USER {
        int Id PK
        nvarchar Email "unique, used to sign in"
        nvarchar PasswordHash "PBKDF2"
        nvarchar Role "Requester or Admin"
    }
    CLINIC_SPACE_REQUEST {
        int Id PK "shown as CSR-00001"
        int RequesterId FK
        int BuildingId FK
        datetime2 StartLocal "UK time"
        datetime2 EndLocal "after start"
        nvarchar Status "Submitted, Accepted, Rejected"
        int DecidedById FK "nullable"
        nvarchar DecisionComment "required on reject"
    }
```

**Request status**

```mermaid
stateDiagram-v2
    [*] --> Submitted : requester submits
    Submitted --> Accepted : admin accepts (comment optional)
    Submitted --> Rejected : admin rejects (reason required)
    Accepted --> [*]
    Rejected --> [*]
```

**Screens and navigation**

```mermaid
flowchart LR
    L["Sign in"] -->|Requester| MR["My requests"]
    L -->|Admin| AL["All requests<br/>search / filter / sort"]
    MR --> NR["New request form"]
    NR -->|submitted| RD["Request details<br/>(own requests only)"]
    MR --> RD
    NR <-->|"opens terms / Back<br/>(answers kept)"| T["Terms and conditions"]
    AL --> AR["Request details<br/>+ Make a decision panel"]
    AR -->|"Accept / Reject"| AR
    AR -. email .-> M[("Email to requester<br/>.eml file")]
```

## Design and security

- Business rules sit in a service layer; endpoints only deal with HTTP.
- Validation runs in the browser for quick feedback and again on the server, which is the one that counts.
- Passwords are hashed with ASP.NET Core's `PasswordHasher` (PBKDF2).
- Sign-in uses an HttpOnly, SameSite=Strict cookie. POST requests also need an antiforgery token in a header (CSRF protection).
- Role checks are enforced by the API on every call. A requester asking for someone else's request gets 404, so IDs can't be probed.
- A decision is a single conditional `UPDATE ... WHERE Status = 'Submitted'`, so a request can only be decided once even if two admins click at the same time.
- The email is sent after the decision is saved; if it fails, the decision stands and the admin is told to contact the requester.
- Sign-in attempts are rate limited, errors are returned as Problem Details without stack traces, and security headers (CSP, X-Frame-Options, nosniff) are set.

More detail, including the requirements checklist, assumptions and diagrams, is in [docs/](docs/).

## Assumptions and trade-offs

See [docs/01-requirements-and-decisions.md](docs/01-requirements-and-decisions.md). The main ones: email is the username, decisions are final, rejections need a reason, times are UK local time, and there is no double-booking check because room availability isn't in scope. With more time I would add Entra ID sign-in, an email outbox with retries, browser end-to-end tests (for example Playwright) and a CI pipeline.

## Use of AI

I used Claude (an AI assistant from Anthropic) throughout this exercise.

**Where it helped**

- **Planning:** turning the brief into the requirements checklist, assumptions and design diagrams in [docs/](docs/).
- **Learning:** explaining React, TypeScript and Tailwind, which were new to me (my background is .NET and SQL Server), and walking me through each step of the build.
- **Code:** Claude wrote the code for both the API and the React front end. It was added in small steps, one commit per step; those commits are marked `Co-Authored-By: Claude`.

**My decisions**

- The stack: .NET 10 Minimal API, EF Core and SQL Server, to match what the team uses, with React + TypeScript for the front end.
- SQL Server on my local instance rather than LocalDB, and emails written to `.eml` files rather than sent.
- Which optional extras to include: admin search, filtering and sorting, audit timestamps and accessibility.

**How I checked and changed the output**

- I checked each requirement against the handout. For example, I confirmed that accepting the terms and conditions is required before submission, and that the app enforces it on the server as well as in the browser.
- I ran the automated tests (49 passing: 34 API and 15 front end), which cover sign-in, role-based access, validation, the accept/reject rules and the form behaviour I asked for.
- I used the app myself in the browser and inspected the data in SQL Server Management Studio.
- Based on that testing, I asked for these changes:
  - Restyled the interface to follow the NHS design system, with a clearer font.
  - Disabled **Submit request** until the terms have been opened and accepted, and added a Back link on the terms page that keeps the answers already entered.
  - Showed validation messages only next to each field, instead of repeating them in a list at the top, and gave the remaining error box (wrong password, server errors) a specific heading.
  - Set the sink and clinical couch answers to No by default.
  - Added icons, a short explanation of the service on the sign-in page, and the user's role (Requester or Administrator) in the header.
  - Changed the footer to show the Trust name without "NHS".
  - Added sample requests for testing, and front-end tests for the form rules above.

I can explain the design, code and trade-offs in the solution, including the parts Claude wrote.
