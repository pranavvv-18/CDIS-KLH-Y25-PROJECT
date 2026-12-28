# Cloud-Based Employee Grievance Management System

> **Aparna Grievance Management System**: Employee Grievance & Resolution Portal

Course project for **Cloud Infrastructure and Services (25CS2206E)**, A.Y. 2026–2027, at **KLH Bachupally Campus, KL University**.

> **Please read first**
>
> - This is an **academic prototype**.
> - **Aparna Enterprises Limited (AEL)**, Hyderabad, is the **case-study organisation**.
> - It is **not an official AEL product** and is not endorsed by AEL. No AEL logo is used.
> - All people, grievances and figures are **fictional**.
> - **Built:** the React frontend, the FastAPI backend and the PostgreSQL database. They run on your own computer.
> - **Not built yet:** deployment on AWS, and sending email.

## Overview

Employees report workplace issues, such as a faulty machine, missing safety equipment or a payslip error, and follow them until they are resolved. Administrators review and assign each grievance. Handlers do the work and record what was done.

It replaces scattered registers, emails and spreadsheets with one record that shows who has a grievance, what has happened and what comes next.

| Administrator dashboard | Employee dashboard |
|---|---|
| ![Administrator dashboard](docs/screenshots/06-admin-dashboard.jpg) | ![Employee dashboard](docs/screenshots/02-employee-dashboard.jpg) |
| **An escalated grievance** | **Analytics** |
| ![Escalated grievance](docs/screenshots/08-admin-escalated-grievance.jpg) | ![Analytics](docs/screenshots/09-analytics.jpg) |

More are in [`docs/screenshots/`](docs/screenshots/).

## Run it

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Node.js 20.19 or newer (22 LTS recommended).

**1. Backend and database.** In the `backend` folder, copy the settings file and change the two values marked `CHANGE`:

```powershell
Copy-Item .env.example .env
```

```powershell
docker compose up -d --build
```

```powershell
docker compose run --rm api python -m scripts.seed
```

**2. Frontend.** In the `frontend` folder:

```powershell
npm install
```

```powershell
npm run dev
```

Open <http://localhost:5173> and sign in with the password `demo1234`:

| Role | Email |
|---|---|
| Employee | `kiran.bhaskar@ael-demo.example` |
| Handler | `vivek.raghunath@ael-demo.example` |
| Administrator | `meera.nandakumar@ael-demo.example` |

To show only the interface, without Docker, use `npm run dev:mock`. It keeps demonstration data in the browser and checks sign-in and permissions there, which is not secure.

| Command | What it does |
|---|---|
| `npm run build`, `npm run lint` | Type-check and build, check code style |
| `npm run verify` | 35 checks on mock mode |
| `docker compose --profile test run --rm --build tests` | 214 backend tests on a throwaway PostgreSQL |

More commands, and running the API without Docker, are in [backend/README.md](backend/README.md).

## What works

| Role | Features |
|---|---|
| **Employee** | Dashboard, submit with attachments, track by stage and timeline, answer questions, confirm or reopen a resolution, ask for confidentiality |
| **Grievance handler** | Work queue by target date, start work, progress updates, internal remarks, request information, escalate, record the resolution |
| **Administrator** | Dashboard, review, priority, assign and reassign, handler workload, decide escalations, reject with an explanation, analytics with CSV export, manage departments, locations, categories and users |
| **Everyone** | Register or sign in, password reset, search, filters, sorting, notifications, profile and settings |

```mermaid
stateDiagram-v2
    [*] --> Submitted
    Submitted --> UnderReview
    UnderReview --> Assigned
    Assigned --> InProgress
    InProgress --> PendingEmployeeResponse
    PendingEmployeeResponse --> InProgress
    InProgress --> Escalated
    Escalated --> InProgress
    InProgress --> Resolved
    Escalated --> Resolved
    Resolved --> Closed
    Resolved --> Assigned: reopened within 14 days
    Closed --> [*]
```

An administrator can reject any open grievance, always with an explanation. The full rules are in [docs/PERMISSIONS.md](docs/PERMISSIONS.md).

## How it works

```mermaid
flowchart LR
    U["Employees, handlers,<br/>administrators"] --> R["React frontend"]
    R <-->|"REST, JSON"| A["FastAPI backend<br/>sign-in, permissions, workflow"]
    A <-->|SQL| D[("PostgreSQL 17")]
    A <-->|Files| F[["Local folder"]]
```

| Topic | In this build |
|---|---|
| Sign-in | Argon2id password hashes, 15-minute access tokens, refresh token in an HttpOnly cookie |
| Permissions | Checked by the backend on every request |
| Status changes | One workflow engine, saved with the timeline and notifications in one transaction |
| Confidential grievances | The handler's data never contains the employee's identity |
| Attachments | Checked by content, stored outside the web root, opened with a two-minute address |
| Analytics | Calculated by PostgreSQL |
| Email | **Not sent.** In development, password links are written to the server log |

## Frontend structure

React 19, TypeScript, Vite, Tailwind CSS v4, Radix primitives in the shadcn/ui style, Lucide icons, React Router, TanStack Query, React Hook Form with Zod, Recharts.

```text
frontend/src
├── app/          Routes and error pages
├── config/       Organisation, roles and upload rules
├── types/        Domain and API types
├── lib/          Lifecycle rules, validation, formatting
├── services/     Service interfaces, http/ for the backend, mock/ for demonstration data
├── mocks/        Fictional data for mock mode
├── hooks/        TanStack Query hooks
├── components/   Shared and grievance-specific components
├── layouts/      Navigation, top bar, sign-in layout
└── features/     Pages, grouped by feature
```

Pages reach data only through `services/`. `VITE_DATA_SOURCE` picks the implementation when the app starts. If the backend cannot be reached, the app says so. It never switches to demonstration data by itself.

## Future work: AWS

This is the **proposed** deployment. None of it exists yet, and no AWS resources have been created.

```mermaid
flowchart LR
    U["Users"] --> R["React frontend"]
    R <-->|HTTPS| E["FastAPI on Amazon EC2"]
    E <-->|SQL| RDS[("Amazon RDS<br/>PostgreSQL")]
    E <-->|Files| S3[["Amazon S3"]]
    E -.->|Logs and metrics| CW["Amazon CloudWatch"]
    IAM["AWS IAM"] -.->|Permissions| E
```

| Part | Ready now | Still to do |
|---|---|---|
| EC2 | Docker image that runs without root | Server, HTTPS, domain |
| RDS | Standard PostgreSQL, migrations, `DATABASE_URL` | Instance, backups, network rules |
| S3 | Storage is behind one interface | S3 version of it, bucket |
| CloudWatch | One JSON log line per request, `/health` | Log shipping, alarms |
| IAM | No AWS keys in the code | Roles |
| Email | One interface | A provider, such as Amazon SES |

## Documentation

| Document | Contents |
|---|---|
| [docs/ROUTES.md](docs/ROUTES.md) | Every page, by role |
| [docs/PERMISSIONS.md](docs/PERMISSIONS.md) | Who can see and do what |
| [docs/MOCK_DATA.md](docs/MOCK_DATA.md) | Demo data, accounts and scenarios |
| [backend/README.md](backend/README.md) | Running, testing and structure of the backend |
| [docs/API_CONTRACT.md](docs/API_CONTRACT.md) | Endpoints, sessions and errors |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, relationships and guarantees |
| [docs/QA_REPORT.md](docs/QA_REPORT.md) | Test results and known limitations |
| [DESIGN.md](DESIGN.md) | Design system |
| [PRODUCT.md](PRODUCT.md) | Users and product principles |

The project abstract (`.docx`) and first-review slides (`.pptx`) in this repository were written before the AEL case study was chosen, so they describe a general complaint system.

## Team

| Name | Roll number |
|---|---|
| Samrat Reddy | 2520030131 |
| Vaka Pranav | 2520030207 |
| S. Ashwanth Reddy | 2520030081 |

**Faculty guide:** Dr. S. Vinay Kumar

**Institution:** KLH Bachupally Campus, KL University, Bowrampet, Hyderabad, Telangana, India

---

<sub>Academic prototype. Not an official Aparna Enterprises product. Project for Cloud Infrastructure and Services (25CS2206E), A.Y. 2026–2027.</sub>
