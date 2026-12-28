# Database

PostgreSQL 17. The tables are defined in [`backend/app/db/models`](../backend/app/db/models) and created by the migrations in [`backend/alembic/versions`](../backend/alembic/versions). A test checks that the two agree.

```mermaid
erDiagram
    departments ||--o{ users : "works in"
    locations ||--o{ users : "works at"
    departments |o--o{ categories : "responsible for"
    departments ||--o{ grievances : "raised in"
    locations ||--o{ grievances : "raised at"
    categories ||--o{ grievances : classifies
    users ||--o{ grievances : submits
    users |o--o{ grievances : handles
    grievances ||--|{ grievance_events : timeline
    grievances ||--o{ attachments : has
    grievances ||--o{ info_requests : has
    grievances ||--o{ escalations : has
    grievances ||--o{ resolutions : has
    grievance_events ||--o{ notifications : causes
    users ||--o{ notifications : receives
    users ||--o{ auth_sessions : "signs in"
    auth_sessions ||--|{ refresh_tokens : has
    users ||--o{ password_reset_tokens : has

    users {
        uuid id PK
        text role "employee, handler or admin"
        text email UK
        text employee_code UK
        text password_hash "Argon2id"
        uuid department_id FK
        uuid location_id FK
        bool is_active
    }
    grievances {
        uuid id PK
        text reference UK "AGR-YYYY-NNNN"
        text status
        text priority
        bool is_confidential
        uuid employee_id FK
        uuid handler_id FK "empty until assigned"
        uuid category_id FK
        uuid department_id FK
        uuid location_id FK
        timestamptz due_at
        timestamptz resolved_at
        text rejection_reason
        int reopen_count
    }
    grievance_events {
        uuid id PK
        bigint seq UK "order"
        uuid grievance_id FK
        uuid actor_id FK
        text type
        text from_status
        text to_status
        text body
        text internal_note
        text visibility "PUBLIC or INTERNAL"
        timestamptz at
    }
    attachments {
        uuid id PK
        uuid grievance_id FK
        uuid uploaded_by_id FK
        text file_name
        text mime_type
        int size_bytes
        text sha256
        text storage_key UK
    }
    notifications {
        uuid id PK
        uuid user_id FK
        uuid event_id FK
        text title
        timestamptz read_at
    }
```

`reference_counters` stands alone: one row per year, holding the last grievance number used.

## What the database itself guarantees

| Guarantee | How |
|---|---|
| Two grievances never share a number | Taking a number locks that year's counter row until the grievance is saved |
| Status and details agree | Checks: a handler from Assigned onwards, a resolution date only when Resolved or Closed, a rejection reason only when Rejected |
| The timeline is never edited | A trigger refuses to update or delete `grievance_events` |
| One open question, escalation and current resolution per grievance | Unique indexes that cover only the open row |
| One notification per person per event | Unique `(user_id, event_id)` |
| No duplicate emails, employee IDs, or setup names in different capitals | Unique columns, and unique indexes on `lower(name)` |
| Records in use cannot be deleted | Foreign keys with `RESTRICT` |

Each step locks the grievance, then saves the status, timeline entry and notifications in one transaction. If two people act at once, the second sees the new status and is refused if the step no longer applies.

Times are stored in UTC. Reports and the year in the grievance number follow Asia/Kolkata.

File contents are not in the database. `attachments.storage_key` points to the file in `backend/uploads`.
