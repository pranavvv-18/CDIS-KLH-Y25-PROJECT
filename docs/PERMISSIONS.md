# Roles and permissions

**The backend enforces every rule here** on every request, whatever the page shows or sends:

| Rule | Where |
|---|---|
| Who the caller is | The user and session are read from the database each time. The token holds no role |
| Which grievances are visible | Part of the SQL query: [`repositories/grievances.py`](../backend/app/repositories/grievances.py) |
| Who can take each step, and from which status | [`workflows/lifecycle.py`](../backend/app/workflows/lifecycle.py) and [`engine.py`](../backend/app/workflows/engine.py) |
| Administrator-only pages | A dependency on each endpoint |

The frontend has its own copy of the rules in [`lifecycle.ts`](../frontend/src/lib/lifecycle.ts), only to decide which buttons to show. That copy is not security.

## What each role can do

| | Employee | Handler | Administrator |
|---|---|---|---|
| See grievances | Own only | Assigned to them only | All |
| Submit a grievance | Yes | No | No |
| See internal remarks and escalation reasons | No | Yes | Yes |
| See the name on a confidential grievance | Own | No ("Name withheld") | Yes |
| Add progress updates and internal remarks | No | Assigned, while open | Any open |
| Set priority | When submitting | No | Any open |
| Assign and reassign | No | No | Yes |
| Manage departments, locations, categories, users | No | No | Yes |
| Analytics, reports, CSV | No | No | Yes |
| Own profile, password, notifications | Yes | Yes | Yes |

On a confidential grievance, the employee's name, ID, email and employee code never leave the database for a handler. Searching for them does not find it either. The employee's own words and files are not changed, so the form asks them not to name themselves.

Someone else's grievance returns the same "not available" answer as one that does not exist.

## Who can make each change

| Action | From | To | Who |
|---|---|---|---|
| Start review | Submitted | Under Review | Administrator |
| Assign handler | Submitted, Under Review | Assigned | Administrator |
| Start work | Assigned | In Progress | Handler |
| Request information | In Progress | Pending Employee Response | Handler |
| Send response | Pending Employee Response | In Progress | Employee |
| Resume without response | Pending Employee Response | In Progress | Handler |
| Escalate | Assigned, In Progress, Pending Employee Response | Escalated | Handler |
| Return with direction | Escalated | In Progress | Administrator |
| Record resolution | In Progress | Resolved | Handler |
| Record resolution | Escalated | Resolved | Administrator |
| Reassign | Assigned, In Progress, Pending Employee Response, Escalated | Assigned | Administrator |
| Close | Resolved | Closed | Employee, Administrator |
| Reopen (within 14 days) | Resolved | Assigned | Employee |
| Reject (explanation required) | Any open status | Rejected | Administrator |

- Assigning straight from Submitted records the review step first.
- Reopening goes to Under Review if the previous handler is no longer active.
- A handler cannot be assigned a grievance they raised.
- Closed and Rejected are final.
- Explanations need at least 15 characters.

## Account rules

- Registration creates employee accounts only.
- A handler with open grievances cannot be deactivated or change role.
- Deactivating an account or resetting its password ends its sessions at once.
- Departments, locations and categories are deactivated, not deleted. Existing grievances keep them.
- Administrators cannot deactivate themselves or change their own role.
