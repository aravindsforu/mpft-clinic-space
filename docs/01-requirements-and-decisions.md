# Requirements, assumptions and decisions

Notes I wrote before starting the build: what the brief asks for, where I had to fill in gaps, and why I picked the approach I did.

## What the app does

MPFT Clinic Space lets staff request a clinical room and lets admin staff accept or reject those requests. There are two roles:

- **Requester**: signs in, raises a request, sees their own requests and the status of each one.
- **Admin**: signs in, sees everyone's requests, opens one and accepts or rejects it.

The spreadsheet I was given has 14 users (4 admins, 10 requesters) and the location hierarchy: 11 regions, 22 sites and 44 buildings, with two sites per region and two buildings per site.

## Requirements checklist

I used this list to track progress, and the IDs appear in some commit messages.

| ID | Requirement | How it's handled |
|---|---|---|
| FR-01 | Username and password sign-in | Login page + `POST /api/auth/login` |
| FR-02 | Passwords stored securely | Hashed with ASP.NET Core's `PasswordHasher` (PBKDF2) |
| FR-03 | User has a role | `Role` column on `Users` |
| FR-04 | Form shows requester's name and email | Taken from the signed-in user |
| FR-05 | Cost code, budget holder name and email | Form fields, validated on both sides |
| FR-06 | Region → Site → Building dropdowns | Each dropdown loads from the API once the previous one is chosen |
| FR-07 | Start and end date/time | Two date-time fields |
| FR-08 | Sink, couch, other requirements | Yes/No for each, plus an optional text box |
| FR-09 | Accept T&Cs before submitting | Checkbox, checked again on the server; acceptance time stored |
| FR-10 | Saved as Submitted | Default status |
| FR-11 | Shows in My Requests | `GET /api/requests/mine` |
| FR-12 to 14 | Admin views all, opens one, accepts/rejects | Admin list and review page |
| FR-15 to 17 | Status changes, requester is emailed, My Requests updates | Status update + email written to `App_Data/emails` |

Also covered: validation, role-based access, error handling, setup docs, and the optional extras (admin filtering/search/sort, audit timestamps, accessibility basics).

## Assumptions

The brief leaves some things open. This is what I assumed:

1. **Email address is the username.** The data has no separate username column.
2. **One role per user.** That's how the data is set up.
3. **Admins don't raise requests.** The brief gives the two roles separate lists of actions.
4. **Decisions are final.** Only a Submitted request can be accepted or rejected, and only once. This also means two admins clicking at the same time can't both win.
5. **Rejections need a reason.** A comment is optional when accepting.
6. **Times are UK local time.** Created/updated timestamps are stored in UTC.
7. **Start has to be in the future, and end has to be after start.**
8. **Cost code** is 3 to 20 letters, numbers or hyphens. I don't know the real format, so I kept the rule loose.
9. **Only the building is stored on a request.** Site and region come from the building, so the three can't disagree.
10. **No double-booking check.** There's no room inventory in scope, so the admin decides.
11. **No patient details in the free-text box.** The form says so.
12. **Demo users are only loaded in Development.**

## Decisions

**.NET API with a React front end.** This is the Trust's stack. Keeping the API separate also means a mobile app could use it later.

**SQL Server, local default instance.** It's the same database engine the Trust uses. In Development the app runs its EF Core migrations and seeds the data on first run, so all you need is an empty SQL Server instance. The default connection string points at `Server=.` with a database called `ClinicSpace`. If you use LocalDB or a named instance instead, you only change that one string, either in `appsettings.Development.json` or through the `ConnectionStrings__ClinicSpace` environment variable.

**Entity Framework Core with migrations.** The schema is kept in source control and builds itself.

**Cookie sign-in rather than JWT.** The cookie is HttpOnly, so JavaScript can't read it, which keeps the session safe from XSS. The trade-off is that POST requests need CSRF protection, so they also send an antiforgery token in a header.

**Business rules in a service layer**, not in the endpoints. That makes them easy to test without HTTP.

**Validation on both sides.** The React form gives quick feedback, but the server re-checks everything because the browser can't be trusted.

**Safe decisions.** The status update only succeeds `WHERE Status = 'Submitted'`, so it's atomic.

**Email is sent after the decision is saved.** If the email fails, the decision still stands and the admin sees a warning. With more time I'd add an outbox table and retries.

**Development email goes to `.eml` files** in `App_Data/emails`, which open in Outlook or any mail client. Switching to real SMTP is a config change.

**Someone else's request returns 404, not 403**, so request IDs can't be probed.

**Errors use the standard Problem Details format**, so the front end handles them all the same way.

**Sign-in is rate limited** to slow down password guessing.

## Not included

- Microsoft Entra ID sign-in. In production this would replace the login page.
- Editing or cancelling requests, room availability and double-booking checks.
- Real SMTP and email retries.
- A CI/CD pipeline.
