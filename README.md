# Cloud-Based Employee Grievance Management System

> **Aparna Grievance Management System**: Employee Grievance & Resolution Portal

Course project for **Cloud Infrastructure and Services (25CS2206E)**, A.Y. 2026–2027, at **KLH Bachupally Campus, KL University**.

> **Please read first**
>
> - This is an **academic prototype**.
> - **Aparna Enterprises Limited (AEL)**, Hyderabad, is the **case-study organisation**.
> - It is **not an official AEL product** and is not endorsed by AEL. No AEL logo is used.
> - All people, grievances and figures are **fictional mock data**.
> - **Only the frontend exists.** Sign-in and permissions are simulated in the browser and are not secure.
> - **Next phase:** the FastAPI backend and PostgreSQL.
> - **Later:** deployment on AWS.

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

Needs Node.js 20.19 or newer (22 LTS recommended).

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run build` | Type-checks and builds into `frontend/dist` |
| `npm run lint` | Checks code style |
| `npm run verify` | Runs 35 checks on the demo data, permissions and workflow |

On the sign-in page, choose a role under **Demonstration access**. The **Demo** menu in the top bar switches role at any time. To sign in by hand, use an email from [docs/MOCK_DATA.md](docs/MOCK_DATA.md) with the password `demo1234`.

Changes are saved in your browser. **Reset demo data** in the sidebar restores the original set.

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

## What is simulated

| Feature | In this build |
|---|---|
| Sign-in, sessions, permissions | Checked in the browser only. Not secure |
| Database | The browser's `localStorage`. Not shared between computers |
| Attachments | Name, type and size are kept. Contents are lost on refresh |
| Password reset | No email is sent. The page opens directly |
| Notifications | Inside the portal only |

## Frontend structure

React 19, TypeScript, Vite, Tailwind CSS v4, Radix primitives in the shadcn/ui style, Lucide icons, React Router, TanStack Query, React Hook Form with Zod, Recharts.

```text
frontend/src
├── app/          Routes and error pages
├── config/       Organisation, roles and upload rules
├── types/        Domain and API types
├── lib/          Lifecycle rules, validation, formatting
├── services/     Service interfaces, and mock/ which implements them
├── mocks/        Fictional data, generator and workflow engine
├── hooks/        TanStack Query hooks
├── components/   Shared and grievance-specific components
├── layouts/      Navigation, top bar, sign-in layout
└── features/     Pages, grouped by feature
```

Pages reach data only through `services/`. Connecting the backend means adding an HTTP version of those interfaces, not rewriting pages.

## Planned system

This is the **proposed** design. None of it is built yet.

```mermaid
flowchart LR
    U["Employees, handlers,<br/>administrators"] --> R["React frontend<br/>(built)"]
    R <-->|HTTPS REST| E["FastAPI on Amazon EC2<br/>(planned)"]
    E <-->|SQL| RDS[("PostgreSQL on Amazon RDS<br/>(planned)")]
    E <-->|Files| S3[["Amazon S3<br/>(planned)"]]
    E -.->|Logs and metrics| CW["Amazon CloudWatch<br/>(planned)"]
    IAM["AWS IAM<br/>(planned)"] -.->|Permissions| E
```

RDS will hold records that are searched and counted, such as users, grievances and timelines. S3 will hold files such as photos and PDFs. Users never connect to either directly.

### Backend phase

1. FastAPI service for the endpoints in [docs/API_CONTRACT.md](docs/API_CONTRACT.md)
2. PostgreSQL tables and migrations
3. Password hashing, real sessions, and permission checks on every request
4. Lifecycle rules enforced on the server
5. File storage and type checking
6. An HTTP implementation of the frontend services

## Documentation

| Document | Contents |
|---|---|
| [docs/ROUTES.md](docs/ROUTES.md) | Every page, by role |
| [docs/PERMISSIONS.md](docs/PERMISSIONS.md) | Who can see and do what |
| [docs/MOCK_DATA.md](docs/MOCK_DATA.md) | Demo data, accounts and scenarios |
| [docs/API_CONTRACT.md](docs/API_CONTRACT.md) | Planned endpoints, types and tables |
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
