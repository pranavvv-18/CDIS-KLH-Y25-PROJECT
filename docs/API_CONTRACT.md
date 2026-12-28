# API contract (planned)

**Nothing here is running yet.** This describes what the FastAPI backend should provide so the frontend can use it without page changes.

- Types: [`frontend/src/types/index.ts`](../frontend/src/types/index.ts)
- Service interfaces, with the endpoint for each method: [`frontend/src/services/contracts.ts`](../frontend/src/services/contracts.ts)
- Current browser-only implementation: `frontend/src/services/mock/`

To connect a backend: add `services/http/` implementing the `Services` interface, then select it in [`services/index.ts`](../frontend/src/services/index.ts). Remove the demo role switcher and `DemoService` at the same time.

## Conventions

- Base path `/api/v1`, JSON, `Authorization: Bearer <token>`.
- Times are ISO 8601 in UTC. The API uses snake_case, and the HTTP client maps it to camelCase.
- Lists return `items`, `total`, `page`, `pageSize`, `totalPages`.
- Errors return a `message` and, for a form field, a `field`.

| Code | Meaning |
|---|---|
| 401 | Not signed in, wrong password, or session ended |
| 403 | Signed in but not allowed, or account deactivated |
| 404 | Missing, **or not visible to this user** |
| 409 | Conflict, such as a duplicate email or a status change that is not allowed |
| 422 | Invalid input |

## Endpoints

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/login` | Public | Sign in |
| `POST /auth/register` | Public | Create an employee account |
| `GET /auth/registration-options` | Public | Active departments and locations |
| `POST /auth/logout` | Any | End the session |
| `GET /auth/me` | Any | Current user |
| `POST /auth/password-reset` | Public | Request a link. Same answer whether or not the account exists |
| `POST /auth/password-reset/confirm` | Public | Set a new password with a token |
| `POST /auth/change-password` | Any | Change own password |
| `PATCH /users/me` | Any | Update own profile |
| `GET /grievances` | Any | List, limited to what the caller may see |
| `POST /grievances` | Employee | Submit, multipart with files |
| `GET /grievances/{id}` | Any | Details and timeline |
| `PATCH /grievances/{id}` | Administrator | Set priority |
| `POST /grievances/{id}/actions` | By action | Every status change except assignment |
| `POST /grievances/{id}/remarks` | Handler, administrator | Progress update or internal remark |
| `PUT /grievances/{id}/assignment` | Administrator | Assign or reassign |
| `GET /assignments/workload` | Administrator | Open work per handler |
| `GET /attachments/{id}/url` | Any | Short-lived download address |
| `GET`, `POST /users`; `PUT`, `PATCH /users/{id}` | Administrator | Manage users |
| `GET`, `POST /departments`; `PUT /departments/{id}` | Administrator to change | Same shape for `/locations` and `/categories` |
| `GET /notifications` | Any | Own notifications |
| `POST /notifications/{id}/read`, `POST /notifications/read-all` | Any | Mark as read |
| `GET /activity?limit=` | Any | Recent events the caller may see |
| `GET /analytics/me` | Any | Totals over visible grievances |
| `GET /analytics/dashboard`, `GET /analytics/report` | Administrator | Dashboard and reports |

`GET /grievances` accepts `search`, `status` (a status, or `open`, `awaiting_assignment`, `completed`), `categoryId`, `departmentId`, `locationId`, `priority`, `handlerId` (or `unassigned`), `overdue`, `sort`, `direction`, `page`, `pageSize`.

## Actions

`POST /grievances/{id}/actions` takes one of:

| `type` | Other fields |
|---|---|
| `START_REVIEW`, `START_WORK` | none |
| `REJECT`, `REOPEN` | `reason` |
| `REQUEST_INFO` | `question` |
| `PROVIDE_INFO` | `message`, `attachments` |
| `RESUME_WORK` | `note` |
| `ESCALATE` | `authority`, `reason` |
| `RETURN_ESCALATION` | `direction` |
| `RESOLVE` | `summary`, `actionTaken` |
| `CLOSE` | `comment` (optional) |

Allowed changes are in [PERMISSIONS.md](PERMISSIONS.md).

## The server must

1. Check role, ownership and assignment on every request.
2. Remove `INTERNAL` events, `internalNote` and escalation reasons from anything sent to an employee.
3. Withhold the employee's name and ID from handlers when `isConfidential` is true, including in search.
4. Write the status change, timeline event and notifications in one transaction.
5. Create the grievance ID (`AGR-YYYY-NNNN`) itself.
6. Check file type by content, and limit to 5 files of 5 MB (JPG, PNG, WebP, PDF).

## Suggested tables

`users`, `departments`, `locations`, `categories`, `grievances`, `grievance_events`, `attachments`, `info_requests`, `escalations`, `resolutions`, `notifications`, `password_reset_tokens`. Field names are in [`frontend/src/mocks/records.ts`](../frontend/src/mocks/records.ts), except that `password` becomes a salted hash.
