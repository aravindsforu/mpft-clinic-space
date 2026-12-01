# Design diagrams

The diagrams are written in Mermaid, which GitHub draws automatically when you view this file.

## 1. Overall architecture

React runs in the browser and talks to the .NET API over JSON. The API is split into layers: endpoints handle HTTP, services hold the business rules, and EF Core handles the database.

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

In development, Vite serves React on port 5173 and forwards `/api` calls to the API on port 5264. For a release, `npm run build` copies the React files into the API's `wwwroot`, so one `dotnet run` serves everything from a single address.

On start-up in Development, the database is migrated and `DatabaseSeeder` loads the supplied location and user data from CSV, plus eight sample requests if the database has none yet.

## 2. Project structure

```mermaid
flowchart TB
    subgraph repo["Repository"]
        direction LR
        subgraph api["src/ClinicSpace.Api"]
            direction TB
            A1["Endpoints/"] --> A2["Services/"] --> A3["Data/"] --> A4["Domain/"]
            A5["Security/"]
        end
        subgraph web["src/clinicspace-web"]
            direction TB
            W1["pages/"] --> W2["components/"]
            W1 --> W3["api/ (fetch helpers)"]
            W1 --> W4["auth/ (who is signed in)"]
        end
        T["tests/ClinicSpace.Tests"]
    end
    T -. tests .-> api
    W3 -. calls .-> A1
```

## 3. Data model

```mermaid
erDiagram
    REGION ||--o{ SITE : has
    SITE ||--o{ BUILDING : has
    BUILDING ||--o{ CLINIC_SPACE_REQUEST : "requested at"
    USER ||--o{ CLINIC_SPACE_REQUEST : raises
    USER |o--o{ CLINIC_SPACE_REQUEST : decides

    REGION {
        int Id PK
        nvarchar Name "unique"
    }
    SITE {
        int Id PK
        int RegionId FK
        nvarchar Name "unique per region"
    }
    BUILDING {
        int Id PK
        int SiteId FK
        nvarchar Name "unique per site"
    }
    USER {
        int Id PK
        nvarchar Name
        nvarchar Email "unique, used to sign in"
        nvarchar PasswordHash "PBKDF2, never plain text"
        nvarchar Role "Requester or Admin"
        bit IsActive
        datetime2 CreatedAtUtc
        datetime2 UpdatedAtUtc
    }
    CLINIC_SPACE_REQUEST {
        int Id PK "shown as CSR-00001"
        int RequesterId FK
        int BuildingId FK
        nvarchar CostCode
        nvarchar BudgetHolderName
        nvarchar BudgetHolderEmail
        datetime2 StartLocal "UK time"
        datetime2 EndLocal "must be after start"
        bit SinkRequired
        bit ClinicalCouchRequired
        nvarchar AdditionalRequirements "optional"
        datetime2 TermsAcceptedAtUtc
        nvarchar Status "Submitted, Accepted, Rejected"
        int DecidedById FK "admin, nullable"
        datetime2 DecidedAtUtc "nullable"
        nvarchar DecisionComment "required on reject"
        datetime2 CreatedAtUtc
        datetime2 UpdatedAtUtc
    }
```

A request stores only the building. Its site and region are reached through the building, so a request can't end up pointing at a site that doesn't match its region. A check constraint in the database also stops an end time that's before the start time.

## 4. Request status

```mermaid
stateDiagram-v2
    [*] --> Submitted : requester submits
    Submitted --> Accepted : admin accepts (comment optional)
    Submitted --> Rejected : admin rejects (reason required)
    Accepted --> [*]
    Rejected --> [*]
    note right of Submitted
        Only a Submitted request can be decided.
        A second decision returns 409 Conflict.
    end note
```

## 5. Signing in

```mermaid
sequenceDiagram
    actor U as User
    participant R as React
    participant A as API
    participant D as Database

    R->>A: GET /api/auth/csrf
    A-->>R: XSRF-TOKEN cookie
    U->>R: enters email + password
    R->>A: POST /api/auth/login (X-XSRF-TOKEN header)
    A->>D: find user by email
    A->>A: verify password hash
    alt wrong email or password
        A-->>R: 401 "email address or password is incorrect"
    else correct
        A-->>R: 200 {name, email, role} + HttpOnly auth cookie
        R->>A: GET /api/auth/csrf (new token for signed-in user)
        R-->>U: Admin → All requests / Requester → My requests
    end
```

## 6. Creating a request

```mermaid
sequenceDiagram
    actor U as Requester
    participant R as React form
    participant A as API
    participant S as RequestService
    participant D as Database

    R->>A: GET /api/locations/regions
    U->>R: picks region
    R->>A: GET /api/locations/regions/{id}/sites
    U->>R: picks site
    R->>A: GET /api/locations/sites/{id}/buildings
    U->>R: fills in the rest (sink and couch start as No)
    U->>R: opens the terms page, comes back (answers kept), ticks the box
    Note over R: Submit is enabled only once the terms<br/>have been opened AND the box is ticked
    U->>R: submits
    R->>R: client-side checks (required fields, end after start)
    R->>A: POST /api/requests
    A->>A: field validation
    A->>S: CreateAsync
    S->>D: building belongs to chosen site and region?
    S->>S: start in future? T&Cs accepted?
    alt problems found
        A-->>R: 400 with errors per field
        R-->>U: message on each field, focus moves to the first one
    else all good
        S->>D: INSERT, status = Submitted
        A-->>R: 201 Created
        R-->>U: request page with "Submitted"
    end
```

## 7. Admin decision and email

```mermaid
sequenceDiagram
    actor Ad as Admin
    participant R as React
    participant A as API
    participant S as RequestService
    participant D as Database
    participant E as Email sender

    Ad->>R: opens request, clicks Accept or Reject
    R->>A: POST /api/admin/requests/{id}/decision
    A->>S: DecideAsync
    S->>D: UPDATE ... SET Status = @decision<br/>WHERE Id = @id AND Status = 'Submitted'
    alt 0 rows updated
        A-->>R: 409 already decided (or 404 not found)
    else 1 row updated
        S->>E: send email to requester
        alt email works
            A-->>R: 200, notificationSent = true
        else email fails
            Note over S,E: decision is kept, error is logged
            A-->>R: 200, notificationSent = false
            R-->>Ad: warning to contact the requester
        end
    end
```

## 8. Screens and navigation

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

The same Request details page serves both roles: admins also see the **Make a decision** panel while the request is Submitted. The header shows the signed-in user's name and role (Requester or Administrator) on every page.

## 9. Who can call what

| Endpoint | Signed out | Requester | Admin |
|---|---|---|---|
| `POST /api/auth/login`, `GET /api/auth/csrf` | yes | yes | yes |
| `GET /api/auth/me`, `POST /api/auth/logout` | 401 | yes | yes |
| `GET /api/locations/...` | 401 | yes | yes |
| `GET /api/requests/mine`, `POST /api/requests` | 401 | yes | 403 |
| `GET /api/requests/{id}` | 401 | own only, others get 404 | any |
| `GET /api/admin/requests` | 401 | 403 | yes |
| `POST /api/admin/requests/{id}/decision` | 401 | 403 | yes |
