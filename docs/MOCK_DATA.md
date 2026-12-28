# Demonstration data

All of it is **fictional**. People, IDs (`DEMO-…`), emails (`@ael-demo.example`, a reserved domain), departments, locations, target times and grievances were invented for this project. They do not describe AEL's real staff, structure, sites or policies.

## Two copies

| Running | Data |
|---|---|
| `npm run dev` with the backend | PostgreSQL, filled by `python -m scripts.seed`. See [backend/README.md](../backend/README.md) |
| `npm run dev:mock` | The browser only. No backend needed |

Both use the same people, places and grievance texts. The backend's copy is `backend/scripts/seed_data/demo.json`. The random choices differ, so numbers such as Resolved and Closed can differ slightly. The scenarios below are in both.

## Where the mock copy lives

| File in `frontend/src/mocks` | Contents |
|---|---|
| `seed-data.ts` | Departments, locations, categories, people, grievance templates |
| `generate.ts` | Builds the dataset, with dates relative to today |
| `workflow.ts` | Applies each action. Used by the generator and the live services |
| `records.ts` | Record shapes, close to the planned tables |
| `db.ts`, `storage.ts` | Saves to and loads from the browser's `localStorage` |

Pages never import these files. They call the services in `frontend/src/services`.

## Contents of a fresh dataset

| | Count |
|---|---|
| Departments / locations / categories | 11 / 5 / 11 |
| Administrators / handlers / employees | 2 / 11 / 20 (one employee is inactive) |
| Grievances | 90, over about six months |
| Open | 23 |
| Overdue | 7 |
| Awaiting assignment | 6 |

| Status | Count | Status | Count |
|---|---|---|---|
| Submitted | 3 | Escalated | 3 |
| Under Review | 3 | Resolved | 4 |
| Assigned | 4 | Closed | 58 |
| In Progress | 7 | Rejected | 5 |
| Pending Employee Response | 3 | | |

## Demo accounts

Every account has the password `demo1234`. In mock mode, the sign-in page also has a button for each role.

| Role | Name | Email |
|---|---|---|
| Employee | Kiran Bhaskar | `kiran.bhaskar@ael-demo.example` |
| Handler | Vivek Raghunath | `vivek.raghunath@ael-demo.example` |
| Administrator | Meera Nandakumar | `meera.nandakumar@ael-demo.example` |

## Scenarios to show

| Scenario | Start here |
|---|---|
| Employee answers a question | Kiran, AGR-2026-0079 |
| Employee confirms or reopens a fix | Kiran, AGR-2026-0067 |
| Handler has overdue work | Vivek, AGR-2026-0069 |
| Critical safety issue needs a handler | Meera, AGR-2026-0090 |
| Escalation needs a decision | Meera, AGR-2026-0081 |
| Handler cannot be deactivated with open work | Meera, Users and roles, Anita Deshmukh |

The year in the IDs follows the current date.

## Saving and resetting

With the backend, `docker compose run --rm api python -m scripts.seed --reset` deletes everything and adds the demo data again. The rest of this section is about mock mode.

Changes are saved in this browser and survive a refresh. **Reset demo data** in the sidebar restores the original set. Each browser has its own copy, so two computers do not share changes.

File contents are not saved. A file you attach can be previewed until the page is refreshed. After that, only its name, type and size remain.
