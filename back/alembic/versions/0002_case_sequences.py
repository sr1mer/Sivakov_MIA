"""case number sequences

Revision ID: 0002
Revises: 0001
Create Date: 2026-05-13
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Функція для автоматичного створення sequence по року
    op.execute("""
        CREATE OR REPLACE FUNCTION get_next_case_number(year INT)
        RETURNS TEXT AS $$
        DECLARE
            seq_name TEXT;
            next_val BIGINT;
        BEGIN
            seq_name := 'case_seq_' || year::TEXT;
            IF NOT EXISTS (
                SELECT 1 FROM pg_sequences WHERE sequencename = seq_name
            ) THEN
                EXECUTE format('CREATE SEQUENCE %I START 1', seq_name);
            END IF;
            EXECUTE format('SELECT nextval(%L)', seq_name) INTO next_val;
            RETURN 'ZB-' || year::TEXT || '-' || LPAD(next_val::TEXT, 5, '0');
        END;
        $$ LANGUAGE plpgsql;
    """)

    # Створюємо sequence для 2024 (seed-дані), не споживаємо значення
    op.execute("CREATE SEQUENCE IF NOT EXISTS case_seq_2024 START 1")


def downgrade() -> None:
    op.execute("DROP FUNCTION IF EXISTS get_next_case_number(INT)")
    op.execute("DROP SEQUENCE IF EXISTS case_seq_2024")
    op.execute("DROP SEQUENCE IF EXISTS case_seq_2025")
    op.execute("DROP SEQUENCE IF EXISTS case_seq_2026")
