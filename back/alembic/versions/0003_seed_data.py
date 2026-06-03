"""seed data for development

Revision ID: 0003
Revises: 0002
Create Date: 2026-05-13
"""

from typing import Sequence, Union
from uuid import uuid4

from alembic import op
from passlib.context import CryptContext
from sqlalchemy import text

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def upgrade() -> None:
    conn = op.get_bind()

    unit_id = str(uuid4())
    admin_id = str(uuid4())
    officer_id = str(uuid4())
    case_id = str(uuid4())
    family_id = str(uuid4())
    h1, h2 = str(uuid4()), str(uuid4())

    # Unit
    conn.execute(text("""
        INSERT INTO units (id, name, code)
        VALUES (:id, :name, :code)
    """), {"id": unit_id, "name": "44 ОАБр", "code": "44-OABr"})

    # Users
    conn.execute(text("""
        INSERT INTO users (id, email, password_hash, full_name, role, unit_id, is_active)
        VALUES (:id, :email, :ph, :fn, 'search_officer', NULL, TRUE)
    """), {"id": admin_id, "email": "admin@zsu.test",
           "ph": pwd.hash("Admin1234!"), "fn": "Адміністратор Системи"})

    conn.execute(text("""
        INSERT INTO users (id, email, password_hash, full_name, role, unit_id, is_active)
        VALUES (:id, :email, :ph, :fn, 'unit_officer', :uid, TRUE)
    """), {"id": officer_id, "email": "officer@zsu.test",
           "ph": pwd.hash("Officer1234!"), "fn": "Іваненко Петро Олексійович",
           "uid": unit_id})

    # Demo case — перший номер для 2024
    conn.execute(text("""
        INSERT INTO cases (
            id, case_number, unit_id, created_by, status,
            person_full_name, person_rank, person_dob, person_call_sign,
            disappeared_at, disappeared_place, circumstances, last_contact_info
        ) VALUES (
            :id,
            (SELECT get_next_case_number(2024)),
            :uid, :cby, 'prisoner',
            'Коваленко Михайло Іванович', 'Сержант',
            '1990-03-15', 'Кобра',
            '2024-08-15 06:30:00+03',
            'Авдіївський напрямок, позиція H-14',
            'Під час бойового виходу втратив зв''язок з підрозділом. '
            'Останній вихід на зв''язок о 06:30.',
            'Телефон не відповідає з 07:10. Рація також мовчить.'
        )
    """), {"id": case_id, "uid": unit_id, "cby": officer_id})

    # Статус: missing → searching
    conn.execute(text("""
        INSERT INTO case_status_history
            (id, case_id, changed_by, old_status, new_status, comment, is_public, changed_at)
        VALUES (:id, :cid, :uid, 'missing', 'searching',
                'Розпочато пошукові заходи. Опитано свідків на позиції.', TRUE,
                '2024-08-15 08:00:00+03')
    """), {"id": h1, "cid": case_id, "uid": officer_id})

    # Статус: searching → prisoner
    conn.execute(text("""
        INSERT INTO case_status_history
            (id, case_id, changed_by, old_status, new_status, comment, is_public, changed_at)
        VALUES (:id, :cid, :uid, 'searching', 'prisoner',
                'За даними розвідки перебуває в полоні на окупованій території.', TRUE,
                '2024-09-02 14:00:00+03')
    """), {"id": h2, "cid": case_id, "uid": admin_id})

    # Family member
    conn.execute(text("""
        INSERT INTO family_members (id, case_id, full_name, relation, email, password_hash, notify_email)
        VALUES (:id, :cid, 'Коваленко Олена Сергіївна', 'дружина',
                'family@test.com', :ph, TRUE)
    """), {"id": family_id, "cid": case_id, "ph": pwd.hash("Family1234!")})


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(text("DELETE FROM family_members WHERE email = 'family@test.com'"))
    conn.execute(text("DELETE FROM case_status_history WHERE comment LIKE '%позиції%' OR comment LIKE '%розвідки%'"))
    conn.execute(text("DELETE FROM cases WHERE person_full_name = 'Коваленко Михайло Іванович'"))
    conn.execute(text("DELETE FROM users WHERE email IN ('admin@zsu.test', 'officer@zsu.test')"))
    conn.execute(text("DELETE FROM units WHERE code = '44-OABr'"))
