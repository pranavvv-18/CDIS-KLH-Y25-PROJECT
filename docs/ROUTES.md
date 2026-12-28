# Routes

Defined in [`frontend/src/app/router.tsx`](../frontend/src/app/router.tsx). Opening a page that belongs to another role sends you to your own dashboard. Opening any portal page signed out sends you to sign-in.

## Public

| Path | Page |
|---|---|
| `/` | Goes to your dashboard, or to sign-in |
| `/login` | Sign in. Mock mode adds demonstration access for each role |
| `/register` | Register an employee account |
| `/forgot-password` | Ask for a reset link (no email is sent) |
| `/reset-password` | Choose a new password (opened from the previous page) |
| any other | Page not found |

## Employee

| Path | Page |
|---|---|
| `/employee` | Dashboard |
| `/employee/grievances` | My grievances |
| `/employee/grievances/new` | Submit a grievance, then the confirmation |
| `/employee/grievances/:id` | Details, timeline, respond, close, reopen |
| `/employee/notifications` | Notifications |
| `/employee/profile` | Profile and settings |

## Grievance handler

| Path | Page |
|---|---|
| `/handler` | Dashboard and work queue |
| `/handler/grievances` | Assigned grievances |
| `/handler/grievances/:id` | Details, status changes, remarks, request information, escalate, resolve |
| `/handler/notifications` | Notifications |
| `/handler/profile` | Profile and settings |

## Administrator

| Path | Page |
|---|---|
| `/admin` | Dashboard |
| `/admin/grievances` | All grievances |
| `/admin/grievances/:id` | Details, review, assign, priority, reject, decide escalations |
| `/admin/assignments` | Waiting for a handler (`?tab=workload` for handler workload) |
| `/admin/escalations` | Escalations waiting for a decision |
| `/admin/analytics` | Analytics and reports, CSV export, print |
| `/admin/departments` | Departments (`?tab=locations` for locations) |
| `/admin/categories` | Grievance categories |
| `/admin/users` | Users and roles |
| `/admin/notifications` | Notifications |
| `/admin/profile` | Profile and settings |

List pages keep search, filters, sorting and page number in the address, so a filtered list survives a refresh. Example: `/admin/grievances?status=ESCALATED`.
