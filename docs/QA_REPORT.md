# QA report

Tested on 28 December 2026, on Windows 11 with the development server and the Claude desktop app's built-in Chromium browser.

## Automated checks

| Check | Result |
|---|---|
| `npx tsc -b` (strict) | Passed |
| `npm run build` | Passed. Largest file: charts, 454 kB (128 kB compressed), loaded only by the dashboard and analytics pages that use it |
| `npm run lint` | 0 errors. Warnings remain about fast refresh and form-library compiler notes |
| `npm run verify` | 35 passed, 0 failed |
| `npm audit` | 0 vulnerabilities |

`npm run verify` runs the real mock services outside the browser. It checks that dashboard figures equal the lists behind them, that search, sorting and paging are correct, who can see what, every status change, and account rules.

## Checked in the browser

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

- No server or shared database. Each browser has its own copy of the data.
- Sign-in and permissions run in the browser and are **not secure**. Demo passwords are stored unprotected.
- File contents are not kept after a refresh.
- Notifications appear only in the portal. No email or text message is sent.
- Every escalation is decided on the administrator's page, whichever authority is named.
- Target times, the 14-day reopening window and escalation authorities are demonstration values.
- English only, light theme only.
