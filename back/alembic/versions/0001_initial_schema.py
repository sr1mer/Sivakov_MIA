"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-05-13
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ENUM типи — DO-block для ідемпотентності
    op.execute("""
        DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role_enum') THEN
                CREATE TYPE user_role_enum AS ENUM ('unit_officer', 'search_officer');
            END IF;
        END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'case_status_enum') THEN
                CREATE TYPE case_status_enum AS ENUM (
                    'missing', 'searching', 'prisoner', 'found_alive',
                    'confirmed_dead', 'returned', 'closed'
                );
            END IF;
        END $$;
    """)

    # units
    op.create_table(
        "units",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("code", sa.String(50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("code"),
    )

    # users
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("role", postgresql.ENUM("unit_officer", "search_officer", name="user_role_enum", create_type=False), nullable=False),
        sa.Column("unit_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("units.id"), nullable=True),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_users_email", "users", ["email"])

    # cases
    op.create_table(
        "cases",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("case_number", sa.String(20), nullable=False),
        sa.Column("unit_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("units.id"), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM("missing", "searching", "prisoner", "found_alive",
                    "confirmed_dead", "returned", "closed", name="case_status_enum", create_type=False),
            nullable=False,
            server_default="missing",
        ),
        sa.Column("person_full_name", sa.String(255), nullable=False),
        sa.Column("person_rank", sa.String(100), nullable=False),
        sa.Column("person_dob", sa.Date, nullable=True),
        sa.Column("person_call_sign", sa.String(100), nullable=True),
        sa.Column("disappeared_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("disappeared_place", sa.String(500), nullable=False),
        sa.Column("circumstances", sa.Text, nullable=False),
        sa.Column("last_contact_info", sa.Text, nullable=True),
        sa.Column("documents_notes", sa.Text, nullable=True),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("case_number"),
    )
    op.create_index("ix_cases_case_number", "cases", ["case_number"])
    op.create_index("ix_cases_unit_id", "cases", ["unit_id"])
    op.create_index("ix_cases_status", "cases", ["status"])

    # case_status_history
    op.create_table(
        "case_status_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id"), nullable=False),
        sa.Column("changed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column(
            "old_status",
            postgresql.ENUM("missing", "searching", "prisoner", "found_alive",
                    "confirmed_dead", "returned", "closed", name="case_status_enum", create_type=False),
            nullable=False,
        ),
        sa.Column(
            "new_status",
            postgresql.ENUM("missing", "searching", "prisoner", "found_alive",
                    "confirmed_dead", "returned", "closed", name="case_status_enum", create_type=False),
            nullable=False,
        ),
        sa.Column("comment", sa.Text, nullable=True),
        sa.Column("is_public", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("changed_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_history_case_id", "case_status_history", ["case_id"])

    # family_members
    op.create_table(
        "family_members",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id"), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("relation", sa.String(100), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("notify_email", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_family_members_email", "family_members", ["email"])


def downgrade() -> None:
    op.drop_table("family_members")
    op.drop_table("case_status_history")
    op.drop_table("cases")
    op.drop_table("users")
    op.drop_table("units")
    op.execute("DROP TYPE IF EXISTS case_status_enum")
    op.execute("DROP TYPE IF EXISTS user_role_enum")
