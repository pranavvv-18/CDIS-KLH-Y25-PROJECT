# API

The FastAPI backend in [`backend/`](../backend/README.md) implements everything here. While it runs in development, Swagger is at <http://localhost:8000/docs>, with every field of every request and response.

- Frontend types: [`frontend/src/types/index.ts`](../frontend/src/types/index.ts)
- Service interfaces: [`frontend/src/services/contracts.ts`](../frontend/src/services/contracts.ts)
- Client: `frontend/src/services/http/`

## Conventions

- Base path `/api/v1`, JSON, `Authorization: Bearer <access token>`.
- Field names are **camelCase** in the JSON. Times are ISO 8601 in UTC. IDs are UUIDs.
- Lists of grievances return `items`, `total`, `page`, `pageSize`, `totalPages`.
- Errors return `{ "status", "message", "field"? }`. `field` names the form field.
- Fields the server does not expect, such as a `role` at registration, are ignored.

| Code | Meaning |
|---|---|
| 400 | The body is not valid JSON |
| 401 | Not signed in, wrong password, or session ended |
| 403 | Signed in but not allowed, or account deactivated |
| 404 | Missing, **or not visible to this user** |
| 409 | Conflict, such as a duplicate email or a status change that is not allowed |
| 413 | Request too large |
| 422 | Invalid input |
| 429 | Too many attempts. `Retry-After` gives the seconds to wait |
| 503 | The database cannot be reached |

## Endpoints

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/login` | Public | Sign in |
| `POST /auth/register` | Public | Create an employee account and sign in |
| `GET /auth/registration-options` | Public | Active departments and locations |
| `POST /auth/refresh` | Session cookie | New access token. 204 when there is no cookie |
| `POST /auth/logout` | Any | End the session |
| `GET /auth/me` | Any | Current user |
| `POST /auth/password-reset` | Public | Request a link. Same answer whether or not the account exists |
| `POST /auth/password-reset/confirm` | Public | Set a new password with a token |
| `POST /auth/change-password` | Any | Change own password. Ends every other session |
| `PATCH /users/me` | Any | Update own name, phone and location |
| `GET /grievances` | Any | List, limited to what the caller may see |
| `POST /grievances` | Employee | Submit, multipart with files |
| `GET /grievances/{id}` | Any | Details and timeline |
| `PATCH /grievances/{id}` | Administrator | Set priority. Nothing else can be changed here |
| `POST /grievances/{id}/actions` | By action | Every status change except assignment |
| `POST /grievances/{id}/remarks` | Handler, administrator | Progress update or internal remark |
| `PUT /grievances/{id}/assignment` | Administrator | Assign or reassign |
| `GET /assignments/workload` | Administrator | Open work per handler |
| `GET /attachments/{id}/url` | Any | Download address that works for two minutes |
| `GET /attachments/{id}/content?token=` | Signed address | The file. Access is checked again |
| `GET`, `POST /users`; `PUT`, `PATCH /users/{id}` | Administrator | Manage users |
| `GET`, `POST /departments`; `PUT /departments/{id}` | Administrator to change | Same shape for `/locations` and `/categories` |
| `GET /notifications` | Any | Own notifications, newest 200 |
| `POST /notifications/{id}/read`, `POST /notifications/read-all` | Any | Mark as read |
| `GET /activity?limit=` | Any | Recent events the caller may see |
| `GET /analytics/me` | Any | Totals over visible grievances |
| `GET /analytics/dashboard`, `GET /analytics/report` | Administrator | Dashboard and reports |
| `GET /health` (no `/api/v1`) | Public | Whether the API and its database are working |

`GET /grievances` accepts `search`, `status` (a status, or `open`, `awaiting_assignment`, `completed`), `categoryId`, `departmentId`, `locationId`, `priority`, `handlerId` (or `unassigned`), `overdue`, `sort`, `direction`, `page`, `pageSize`.

## Actions

`POST /grievances/{id}/actions` takes one of:

| `type` | Other fields |
|---|---|
| `START_REVIEW`, `START_WORK` | none |
| `REJECT`, `REOPEN` | `reason` |
| `REQUEST_INFO` | `question` |
| `PROVIDE_INFO` | `message`, `attachments` (multipart when there are files) |
| `RESUME_WORK` | `note` |
| `ESCALATE` | `authority`, `reason` |
| `RETURN_ESCALATION` | `direction` |
| `RESOLVE` | `summary`, `actionTaken` |
| `CLOSE` | `comment` (optional) |

Allowed changes are in [PERMISSIONS.md](PERMISSIONS.md).

## Sessions

Signing in returns `{ user, accessToken, expiresAt }` and sets an HttpOnly cookie, `ael_refresh`.

1. The page keeps the access token in memory only. It lasts 15 minutes.
2. `POST /auth/refresh` swaps the cookie for a new one and returns a new access token. The client calls it on load, shortly before expiry, and after a 401.
3. A cookie that was already swapped ends the whole session if it is used again after 10 seconds, because someone may have copied it.

## Differences from the planned contract

The first version of this document was written before the backend. These points changed:

| Planned | Built | Why |
|---|---|---|
| snake_case JSON, mapped by the client | camelCase JSON | The query parameters, paging and form error fields were already camelCase, so mapping only the rest would have been inconsistent |
| `GET /auth/me` restores a session | `POST /auth/refresh` does | The long-lived token is in an HttpOnly cookie. `/auth/me` still exists |
| Attachment address only | Added `/attachments/{id}/content` | It serves files from local storage. With S3, `/url` can return a presigned S3 address instead |
| Not specified | A handler cannot be assigned a grievance they raised | They would be judging their own case |
