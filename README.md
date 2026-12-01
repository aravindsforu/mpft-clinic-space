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

## Tests

```powershell
dotnet test
```

31 tests. API tests start the app in memory with `WebApplicationFactory` and each test class uses its own temporary SQL Server database, which is deleted afterwards. Set `CLINICSPACE_TEST_SERVER` to point the tests at a different server.

## Email

In development, emails are not sent. They are written as `.eml` files to `src/ClinicSpace.Api/App_Data/emails/`; open one in Outlook or any mail client to see exactly what the requester would receive. Setting `Email:Mode` to `Smtp` (with `Email:Smtp:Host` etc.) sends real email instead.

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

See [docs/01-requirements-and-decisions.md](docs/01-requirements-and-decisions.md). The main ones: email is the username, decisions are final, rejections need a reason, times are UK local time, and there is no double-booking check because room availability isn't in scope. With more time I would add Entra ID sign-in, an email outbox with retries, front-end tests and a CI pipeline.

## Use of AI

I used Claude (an AI assistant from Anthropic) heavily in this exercise. It helped me plan the design and diagrams, explained React and Tailwind concepts that were new to me, and wrote the code, which was added in small steps with one commit per step (marked `Co-Authored-By: Claude`). I directed the work, chose the stack and the database, and ran and tested the result.
