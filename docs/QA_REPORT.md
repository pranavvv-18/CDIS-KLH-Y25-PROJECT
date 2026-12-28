# QA report

Tested on 28 December 2026, on Windows 11, with Docker Desktop and the Claude desktop app's built-in Chromium browser.

## Backend and frontend together

### Automated checks

| Check | Result |
|---|---|
| Backend tests in Docker, on PostgreSQL 17 | 214 passed, 0 failed |
| `ruff check` | Passed |
| Migration upgrade, downgrade and upgrade again | Passed. The tables match the models |
| Frontend `tsc`, `npm run build` | Passed. The build contains no mock data |
| `npm run lint` | 0 errors, warnings as below |
| `npm run verify` (mock mode) | 35 passed, 0 failed |

The backend tests try every action from every status as every role: the allowed ones must work, and the rest must be refused and change nothing. They also cover simultaneous submissions, assignments and closures, undoing a step that fails halfway, confidential names, internal remarks, file checks and expired links.

### In the browser, with the real backend

One confidential grievance was taken through its whole life by three accounts:

| Who | What was done |
|---|---|
| Employee | Signed in, submitted with an image, opened the image |
| Administrator | Saw it on the dashboard, assigned it with an internal note |
| Handler | Saw "Name withheld". The raw response had no name, ID or code. Started work, asked a question |
| Everyone | Containers removed and started again. The data, file and session were still there |
| Employee | Answered. The internal note was not visible |
| Handler, employee | Recorded the resolution, then closed it |

Also checked: registration, wrong password, password reset through the link in the server log, notifications, a PDF attachment, being sent back from an administrator page as an employee, every administrator page, sign out, and the message shown when the server is down.

Escalation, rejection, reopening, reassignment, setup changes and user changes were tested by the automated tests, not by hand with the real backend.

## Frontend in mock mode

This section is from the earlier frontend phase.

### Automated checks

| Check | Result |
|---|---|
| `npx tsc -b` (strict) | Passed |
| `npm run build` | Passed. Largest file: charts, 454 kB (128 kB compressed), loaded only by the dashboard and analytics pages that use it |
| `npm run lint` | 0 errors. Warnings remain about fast refresh and form-library compiler notes |
| `npm run verify` | 35 passed, 0 failed |
| `npm audit` | 0 vulnerabilities |

`npm run verify` runs the real mock services outside the browser. It checks that dashboard figures equal the lists behind them, that search, sorting and paging are correct, who can see what, every status change, and account rules.

### Checked in the browser

| Area | What was done |
|---|---|
| Sign-in | Demo access for all three roles, wrong password, registration with errors, password reset, sign out |
| Employee | Submitted with a real image, previewed it, tracked it, answered a question, reopened a resolved grievance |
| Handler | Request information, resume, progress update, escalate, record resolution |
| Administrator | Assign, reassign, reject, return an escalation, add, edit and deactivate a department, blocked from deactivating a busy handler |
| Privacy | An employee opening another person's grievance is refused. Internal notes did not appear in the employee's view |
| Lists | Search, status filter, sorting, paging, empty result |
| Reports | CSV content matched the figures on screen |
| Saved data | Changes survived page reloads. Reset restored the original data |
| Other | Notifications marked as read, profile saved, page not found, opening another role's page |

**Screen sizes.** Every portal page was opened at 1440, 1280, 768 and 375 pixels wide and measured: none scrolled sideways as a page. Only a sample was also inspected by eye at tablet and phone widths. On phones, setup, user and workload tables scroll inside their panel.

**Console.** No errors in the final run. Errors seen earlier came from the development server while files were being changed.

## Found and fixed during testing

- The assign button was pushed out of view in the main table.
- On phones, dashboard panels were 4 pixels too wide, stage tick marks were misaligned, and the product name was cut off.
- The row menu in wide tables was out of reach on phones.
- Dialog contents disappeared before the dialog finished closing.

## Not tested

- Firefox, Safari, and real phones or tablets
- Screen readers, or a formal accessibility audit
- The printed report layout (the button is present, the output was not checked)
- Load, security or long-term use

## Known limitations

- Email is not sent. Password links are only written to the server log in development.
- Notifications appear only in the portal, and are refreshed by the page rather than pushed.
- Uploaded files are not scanned for viruses.
- Sign-in attempt limits are kept in memory and reset when the server restarts.
- It runs on one computer. Nothing is deployed on AWS.
- Mock mode checks sign-in and permissions in the browser and is **not secure**.
- Every escalation is decided on the administrator's page, whichever authority is named.
- Target times, the 14-day reopening window and escalation authorities are demonstration values.
- English only, light theme only.
