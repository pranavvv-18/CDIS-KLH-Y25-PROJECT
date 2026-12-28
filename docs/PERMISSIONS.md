# Roles and permissions

The rules are in [`frontend/src/lib/lifecycle.ts`](../frontend/src/lib/lifecycle.ts). The interface uses them to decide which actions to show, and the mock services check them again on every call.

> **This is not security.** Everything runs in the browser, where a user could change it. The FastAPI backend must enforce every rule here itself.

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
- Closed and Rejected are final.
- Explanations need at least 15 characters.

## Account rules

- Registration creates employee accounts only.
- A handler with open grievances cannot be deactivated or change role.
- Administrators cannot deactivate themselves or change their own role.
