"""initial schema

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


PROTECT_TIMELINE = """
CREATE FUNCTION refuse_event_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'The grievance timeline is append-only.' USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER grievance_events_append_only BEFORE UPDATE OR DELETE ON grievance_events
    FOR EACH ROW EXECUTE FUNCTION refuse_event_change();
"""


def upgrade() -> None:
    op.create_table(
        "departments",
        sa.Column("code", sa.String(length=6), nullable=False),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("description", sa.String(length=200), server_default="", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_departments")),
        sa.UniqueConstraint("code", name=op.f("uq_departments_code")),
    )
    op.create_index("uq_departments_name_lower", "departments", [sa.literal_column("lower(name)")], unique=True)
    op.create_table(
        "locations",
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("description", sa.String(length=200), server_default="", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_locations")),
    )
    op.create_index("uq_locations_name_lower", "locations", [sa.literal_column("lower(name)")], unique=True)
    op.create_table(
        "reference_counters",
        sa.Column("year", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("last_value", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("year", name=op.f("pk_reference_counters")),
    )
    op.create_table(
        "categories",
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("description", sa.String(length=200), server_default="", nullable=False),
        sa.Column("responsible_department_id", sa.Uuid(), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["responsible_department_id"],
            ["departments.id"],
            name=op.f("fk_categories_responsible_department_id_departments"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_categories")),
    )
    op.create_index("uq_categories_name_lower", "categories", [sa.literal_column("lower(name)")], unique=True)
    op.create_table(
        "users",
        sa.Column("role", sa.String(length=24), nullable=False),
        sa.Column("full_name", sa.String(length=80), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("employee_code", sa.String(length=16), nullable=False),
        sa.Column("designation", sa.String(length=60), nullable=False),
        sa.Column("department_id", sa.Uuid(), nullable=False),
        sa.Column("location_id", sa.Uuid(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("role IN ('employee', 'handler', 'admin')", name=op.f("ck_users_role_known")),
        sa.CheckConstraint("email = lower(email)", name=op.f("ck_users_email_lowercase")),
        sa.CheckConstraint("employee_code = upper(employee_code)", name=op.f("ck_users_employee_code_uppercase")),
        sa.ForeignKeyConstraint(
            ["department_id"], ["departments.id"], name=op.f("fk_users_department_id_departments"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["location_id"], ["locations.id"], name=op.f("fk_users_location_id_locations"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        sa.UniqueConstraint("email", name=op.f("uq_users_email")),
        sa.UniqueConstraint("employee_code", name=op.f("uq_users_employee_code")),
    )
    op.create_index(op.f("ix_users_department_id"), "users", ["department_id"], unique=False)
    op.create_index(op.f("ix_users_location_id"), "users", ["location_id"], unique=False)
    op.create_index(op.f("ix_users_role_is_active"), "users", ["role", "is_active"], unique=False)
    op.create_table(
        "auth_sessions",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("remember", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_auth_sessions_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_auth_sessions")),
    )
    op.create_index(op.f("ix_auth_sessions_expires_at"), "auth_sessions", ["expires_at"], unique=False)
    op.create_index(op.f("ix_auth_sessions_user_id"), "auth_sessions", ["user_id"], unique=False)
    op.create_table(
        "grievances",
        sa.Column("reference", sa.String(length=16), nullable=False),
        sa.Column("title", sa.String(length=100), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category_id", sa.Uuid(), nullable=False),
        sa.Column("department_id", sa.Uuid(), nullable=False),
        sa.Column("location_id", sa.Uuid(), nullable=False),
        sa.Column("employee_id", sa.Uuid(), nullable=False),
        sa.Column("handler_id", sa.Uuid(), nullable=True),
        sa.Column("priority", sa.String(length=24), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("is_confidential", sa.Boolean(), nullable=False),
        sa.Column("target_from", sa.DateTime(timezone=True), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("reopen_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "(status = 'REJECTED') = (rejection_reason IS NOT NULL)", name=op.f("ck_grievances_rejection_reason_matches_status")
        ),
        sa.CheckConstraint(
            "(status IN ('RESOLVED', 'CLOSED')) = (resolved_at IS NOT NULL)", name=op.f("ck_grievances_resolved_at_matches_status")
        ),
        sa.CheckConstraint("priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", name=op.f("ck_grievances_priority_known")),
        sa.CheckConstraint(
            "status IN ('SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED', 'RESOLVED', 'CLOSED', 'REJECTED')",
            name=op.f("ck_grievances_status_known"),
        ),
        sa.CheckConstraint(
            "status NOT IN ('ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED', 'RESOLVED', 'CLOSED') OR handler_id IS NOT NULL",
            name=op.f("ck_grievances_handler_after_assignment"),
        ),
        sa.CheckConstraint(
            "status NOT IN ('SUBMITTED', 'UNDER_REVIEW') OR handler_id IS NULL", name=op.f("ck_grievances_no_handler_before_assignment")
        ),
        sa.CheckConstraint("reopen_count >= 0", name=op.f("ck_grievances_reopen_count_positive")),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], name=op.f("fk_grievances_category_id_categories"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["department_id"], ["departments.id"], name=op.f("fk_grievances_department_id_departments"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["employee_id"], ["users.id"], name=op.f("fk_grievances_employee_id_users"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["handler_id"], ["users.id"], name=op.f("fk_grievances_handler_id_users"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["location_id"], ["locations.id"], name=op.f("fk_grievances_location_id_locations"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_grievances")),
        sa.UniqueConstraint("reference", name=op.f("uq_grievances_reference")),
    )
    op.create_index(op.f("ix_grievances_category_id"), "grievances", ["category_id"], unique=False)
    op.create_index(op.f("ix_grievances_created_at"), "grievances", ["created_at"], unique=False)
    op.create_index(op.f("ix_grievances_department_id"), "grievances", ["department_id"], unique=False)
    op.create_index(op.f("ix_grievances_employee_id_created_at"), "grievances", ["employee_id", "created_at"], unique=False)
    op.create_index(op.f("ix_grievances_handler_id_status"), "grievances", ["handler_id", "status"], unique=False)
    op.create_index(op.f("ix_grievances_location_id"), "grievances", ["location_id"], unique=False)
    op.create_index(op.f("ix_grievances_resolved_at"), "grievances", ["resolved_at"], unique=False)
    op.create_index(op.f("ix_grievances_status_due_at"), "grievances", ["status", "due_at"], unique=False)
    op.create_table(
        "password_reset_tokens",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_password_reset_tokens_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_password_reset_tokens")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_password_reset_tokens_token_hash")),
    )
    op.create_index(op.f("ix_password_reset_tokens_user_id"), "password_reset_tokens", ["user_id"], unique=False)
    op.create_table(
        "attachments",
        sa.Column("grievance_id", sa.Uuid(), nullable=False),
        sa.Column("uploaded_by_id", sa.Uuid(), nullable=False),
        sa.Column("file_name", sa.String(length=150), nullable=False),
        sa.Column("mime_type", sa.String(length=50), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("sha256", sa.String(length=64), nullable=False),
        sa.Column("storage_key", sa.String(length=80), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint("size_bytes > 0", name=op.f("ck_attachments_size_positive")),
        sa.ForeignKeyConstraint(
            ["grievance_id"], ["grievances.id"], name=op.f("fk_attachments_grievance_id_grievances"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["uploaded_by_id"], ["users.id"], name=op.f("fk_attachments_uploaded_by_id_users"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_attachments")),
        sa.UniqueConstraint("storage_key", name=op.f("uq_attachments_storage_key")),
    )
    op.create_index(op.f("ix_attachments_grievance_id"), "attachments", ["grievance_id"], unique=False)
    op.create_table(
        "escalations",
        sa.Column("grievance_id", sa.Uuid(), nullable=False),
        sa.Column("authority", sa.String(length=60), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("raised_by_id", sa.Uuid(), nullable=False),
        sa.Column("raised_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("decided_by_id", sa.Uuid(), nullable=True),
        sa.Column("outcome", sa.String(length=24), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["decided_by_id"], ["users.id"], name=op.f("fk_escalations_decided_by_id_users"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["grievance_id"], ["grievances.id"], name=op.f("fk_escalations_grievance_id_grievances"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["raised_by_id"], ["users.id"], name=op.f("fk_escalations_raised_by_id_users"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_escalations")),
    )
    op.create_index(op.f("ix_escalations_grievance_id"), "escalations", ["grievance_id"], unique=False)
    op.create_index("uq_escalations_open", "escalations", ["grievance_id"], unique=True, postgresql_where=sa.text("closed_at IS NULL"))
    op.create_table(
        "grievance_events",
        sa.Column("seq", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("grievance_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=24), nullable=False),
        sa.Column("from_status", sa.String(length=24), nullable=True),
        sa.Column("to_status", sa.String(length=24), nullable=True),
        sa.Column("body", sa.Text(), nullable=True),
        sa.Column("internal_note", sa.Text(), nullable=True),
        sa.Column("visibility", sa.String(length=24), nullable=False),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "type IN ('SUBMITTED', 'REVIEW_STARTED', 'ASSIGNED', 'REASSIGNED', 'WORK_STARTED', 'PROGRESS_UPDATE', 'INTERNAL_REMARK', 'PRIORITY_CHANGED', 'INFO_REQUESTED', 'INFO_PROVIDED', 'WORK_RESUMED', 'ESCALATED', 'ESCALATION_RETURNED', 'RESOLVED', 'REOPENED', 'CLOSED', 'REJECTED')",
            name=op.f("ck_grievance_events_type_known"),
        ),
        sa.CheckConstraint("visibility IN ('PUBLIC', 'INTERNAL')", name=op.f("ck_grievance_events_visibility_known")),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], name=op.f("fk_grievance_events_actor_id_users"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["grievance_id"], ["grievances.id"], name=op.f("fk_grievance_events_grievance_id_grievances"), ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_grievance_events")),
        sa.UniqueConstraint("seq", name=op.f("uq_grievance_events_seq")),
    )
    op.create_index(op.f("ix_grievance_events_at"), "grievance_events", ["at"], unique=False)
    op.create_index(op.f("ix_grievance_events_grievance_id_seq"), "grievance_events", ["grievance_id", "seq"], unique=False)
    op.create_table(
        "info_requests",
        sa.Column("grievance_id", sa.Uuid(), nullable=False),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("requested_by_id", sa.Uuid(), nullable=False),
        sa.Column("requested_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("answered", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["grievance_id"], ["grievances.id"], name=op.f("fk_info_requests_grievance_id_grievances"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["requested_by_id"], ["users.id"], name=op.f("fk_info_requests_requested_by_id_users"), ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_info_requests")),
    )
    op.create_index(op.f("ix_info_requests_grievance_id"), "info_requests", ["grievance_id"], unique=False)
    op.create_index("uq_info_requests_open", "info_requests", ["grievance_id"], unique=True, postgresql_where=sa.text("closed_at IS NULL"))
    op.create_table(
        "refresh_tokens",
        sa.Column("session_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["session_id"], ["auth_sessions.id"], name=op.f("fk_refresh_tokens_session_id_auth_sessions"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_refresh_tokens")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_refresh_tokens_token_hash")),
    )
    op.create_index(op.f("ix_refresh_tokens_session_id"), "refresh_tokens", ["session_id"], unique=False)
    op.create_table(
        "resolutions",
        sa.Column("grievance_id", sa.Uuid(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("action_taken", sa.Text(), nullable=False),
        sa.Column("resolved_by_id", sa.Uuid(), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("superseded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["grievance_id"], ["grievances.id"], name=op.f("fk_resolutions_grievance_id_grievances"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["resolved_by_id"], ["users.id"], name=op.f("fk_resolutions_resolved_by_id_users"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_resolutions")),
    )
    op.create_index(op.f("ix_resolutions_grievance_id"), "resolutions", ["grievance_id"], unique=False)
    op.create_index(
        "uq_resolutions_current", "resolutions", ["grievance_id"], unique=True, postgresql_where=sa.text("superseded_at IS NULL")
    )
    op.create_table(
        "notifications",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("grievance_id", sa.Uuid(), nullable=False),
        sa.Column("event_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=80), nullable=False),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["event_id"], ["grievance_events.id"], name=op.f("fk_notifications_event_id_grievance_events"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["grievance_id"], ["grievances.id"], name=op.f("fk_notifications_grievance_id_grievances"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_notifications_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notifications")),
        sa.UniqueConstraint("user_id", "event_id", name=op.f("uq_notifications_user_id_event_id")),
    )
    op.create_index(op.f("ix_notifications_grievance_id"), "notifications", ["grievance_id"], unique=False)
    op.create_index(op.f("ix_notifications_user_id_at"), "notifications", ["user_id", "at"], unique=False)
    op.execute(PROTECT_TIMELINE)


def downgrade() -> None:
    op.drop_index(op.f("ix_notifications_user_id_at"), table_name="notifications")
    op.drop_index(op.f("ix_notifications_grievance_id"), table_name="notifications")
    op.drop_table("notifications")
    op.drop_index("uq_resolutions_current", table_name="resolutions", postgresql_where=sa.text("superseded_at IS NULL"))
    op.drop_index(op.f("ix_resolutions_grievance_id"), table_name="resolutions")
    op.drop_table("resolutions")
    op.drop_index(op.f("ix_refresh_tokens_session_id"), table_name="refresh_tokens")
    op.drop_table("refresh_tokens")
    op.drop_index("uq_info_requests_open", table_name="info_requests", postgresql_where=sa.text("closed_at IS NULL"))
    op.drop_index(op.f("ix_info_requests_grievance_id"), table_name="info_requests")
    op.drop_table("info_requests")
    op.drop_index(op.f("ix_grievance_events_grievance_id_seq"), table_name="grievance_events")
    op.drop_index(op.f("ix_grievance_events_at"), table_name="grievance_events")
    op.drop_table("grievance_events")
    op.drop_index("uq_escalations_open", table_name="escalations", postgresql_where=sa.text("closed_at IS NULL"))
    op.drop_index(op.f("ix_escalations_grievance_id"), table_name="escalations")
    op.drop_table("escalations")
    op.drop_index(op.f("ix_attachments_grievance_id"), table_name="attachments")
    op.drop_table("attachments")
    op.drop_index(op.f("ix_password_reset_tokens_user_id"), table_name="password_reset_tokens")
    op.drop_table("password_reset_tokens")
    op.drop_index(op.f("ix_grievances_status_due_at"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_resolved_at"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_location_id"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_handler_id_status"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_employee_id_created_at"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_department_id"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_created_at"), table_name="grievances")
    op.drop_index(op.f("ix_grievances_category_id"), table_name="grievances")
    op.drop_table("grievances")
    op.drop_index(op.f("ix_auth_sessions_user_id"), table_name="auth_sessions")
    op.drop_index(op.f("ix_auth_sessions_expires_at"), table_name="auth_sessions")
    op.drop_table("auth_sessions")
    op.drop_index(op.f("ix_users_role_is_active"), table_name="users")
    op.drop_index(op.f("ix_users_location_id"), table_name="users")
    op.drop_index(op.f("ix_users_department_id"), table_name="users")
    op.drop_table("users")
    op.drop_index("uq_categories_name_lower", table_name="categories")
    op.drop_table("categories")
    op.drop_table("reference_counters")
    op.drop_index("uq_locations_name_lower", table_name="locations")
    op.drop_table("locations")
    op.drop_index("uq_departments_name_lower", table_name="departments")
    op.drop_table("departments")
    op.execute("DROP FUNCTION refuse_event_change")
