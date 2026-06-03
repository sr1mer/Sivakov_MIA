"""more seed data for development

Revision ID: 0005
Revises: 0004
Create Date: 2026-05-20
"""

from datetime import date, datetime, timezone
from typing import Sequence, Union
from uuid import uuid4

from alembic import op
from passlib.context import CryptContext
from sqlalchemy import text

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def dt(s: str) -> datetime:
    """Parse 'YYYY-MM-DD HH:MM:SS+HH' into timezone-aware datetime."""
    from datetime import timezone as tz
    import re
    m = re.match(r'(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\+(\d{2})', s)
    assert m
    naive = datetime.fromisoformat(m.group(1))
    offset_h = int(m.group(2))
    aware = naive.replace(tzinfo=timezone(
        __import__('datetime').timedelta(hours=offset_h)
    ))
    return aware


def upgrade() -> None:
    conn = op.get_bind()

    # ── IDs ──────────────────────────────────────────────────────────────────
    unit2_id    = str(uuid4())
    unit3_id    = str(uuid4())
    officer2_id = str(uuid4())
    officer3_id = str(uuid4())
    case_ids    = [str(uuid4()) for _ in range(9)]
    fam_ids     = [str(uuid4()) for _ in range(5)]

    # ── Units ─────────────────────────────────────────────────────────────────
    conn.execute(text("""
        INSERT INTO units (id, name, code) VALUES
        (:id2, '72 ОМБр', '72-OMBr'),
        (:id3, '3 ОШБ',   '3-OSHBn')
    """), {"id2": unit2_id, "id3": unit3_id})

    # ── Officers ──────────────────────────────────────────────────────────────
    conn.execute(text("""
        INSERT INTO users (id, email, password_hash, full_name, role, unit_id, is_active)
        VALUES (:id, :email, :ph, :fn, 'unit_officer', :uid, TRUE)
    """), {"id": officer2_id, "email": "officer2@zsu.test",
           "ph": pwd.hash("Officer1234!"), "fn": "Мельник Василь Петрович",
           "uid": unit2_id})

    conn.execute(text("""
        INSERT INTO users (id, email, password_hash, full_name, role, unit_id, is_active)
        VALUES (:id, :email, :ph, :fn, 'unit_officer', :uid, TRUE)
    """), {"id": officer3_id, "email": "officer3@zsu.test",
           "ph": pwd.hash("Officer1234!"), "fn": "Шевченко Андрій Миколайович",
           "uid": unit3_id})

    # ── Fetch existing IDs ────────────────────────────────────────────────────
    unit1_id    = str(conn.execute(text("SELECT id FROM units WHERE code='44-OABr'")).scalar())
    officer1_id = str(conn.execute(text("SELECT id FROM users WHERE email='officer@zsu.test'")).scalar())
    admin_id    = str(conn.execute(text("SELECT id FROM users WHERE email='admin@zsu.test'")).scalar())

    # ── Cases ─────────────────────────────────────────────────────────────────
    cases = [
        dict(id=case_ids[0], uid=unit2_id,    cby=officer2_id,
             year=2025, status='missing',
             name='Бойко Олександр Петрович',      rank='Солдат',
             dob=date(2002, 7, 22), sign=None,
             at=dt('2025-03-10 03:15:00+02'),
             place="Куп'янський напрямок, лісосмуга Н-7",
             circ='Під час нічного маршу відстав від колони. Сліди знайдено за 2 км від місця виходу.',
             contact="Останнє повідомлення о 02:40. Рація відповідала, потім зв'язок обірвався."),

        dict(id=case_ids[1], uid=unit1_id,    cby=officer1_id,
             year=2025, status='searching',
             name='Гриценко Дмитро Вікторович',    rank='Старший солдат',
             dob=date(1998, 11, 5), sign='Вовк',
             at=dt('2025-01-18 11:30:00+02'),
             place='Торецький напрямок, опорний пункт «Зоря»',
             circ='Не повернувся з розвідувального виходу. Група з трьох осіб — двоє повернулись.',
             contact='Бойові товариші бачили його о 10:50. Після обстрілу слід обривається.'),

        dict(id=case_ids[2], uid=unit3_id,    cby=officer3_id,
             year=2024, status='prisoner',
             name='Ткаченко Роман Іванович',       rank='Капрал',
             dob=date(1995, 4, 30), sign='Рокет',
             at=dt('2024-11-22 07:00:00+02'),
             place='Покровський напрямок, с. Мирне',
             circ="Оточений разом із двома бійцями під час відступу. Зв'язок втрачено о 07:15.",
             contact='Перехоплена радіопередача підтвердила захоплення в полон.'),

        dict(id=case_ids[3], uid=unit2_id,    cby=officer2_id,
             year=2024, status='found_alive',
             name='Панченко Сергій Олегович',      rank='Молодший сержант',
             dob=date(1993, 9, 12), sign='Барс',
             at=dt('2024-07-05 14:00:00+03'),
             place='Запорізький напрямок, позиція Д-9',
             circ='Зник під час ротації. Евакуаційний транспорт не прибув вчасно.',
             contact="Зв'язок пропав о 14:30. Телефон недоступний."),

        dict(id=case_ids[4], uid=unit1_id,    cby=officer1_id,
             year=2024, status='returned',
             name='Лисенко Ігор Васильович',       rank='Сержант',
             dob=date(1989, 2, 14), sign=None,
             at=dt('2024-05-20 09:00:00+03'),
             place='Харківський напрямок, с. Вовчанськ',
             circ='Потрапив під мінометний обстріл. Побратими втратили контакт під час відходу.',
             contact='Востаннє виходив на зв\'язок о 08:45.'),

        dict(id=case_ids[5], uid=unit3_id,    cby=officer3_id,
             year=2024, status='confirmed_dead',
             name='Кравченко Максим Олексійович',  rank='Старший сержант',
             dob=date(1988, 12, 1), sign='Сіра',
             at=dt('2024-04-03 16:20:00+03'),
             place='Авдіївський напрямок, будівля 37-К',
             circ='Не вийшов із будівлі після прямого влучення снаряду. Евакуювати не вдалося.',
             contact='Останній сеанс зв\'язку о 15:50. Підтверджено загибель за даними ДНК.'),

        dict(id=case_ids[6], uid=unit2_id,    cby=officer2_id,
             year=2023, status='closed',
             name='Стець Юрій Богданович',         rank='Солдат',
             dob=date(2000, 6, 8), sign=None,
             at=dt('2023-12-15 05:30:00+02'),
             place='Бахмутський напрямок, ліс Зелений',
             circ='Зник під час нічного чергування. Знайдений живим у цивільному шпиталі наступного дня.',
             contact='Нетравматична ситуація. Справу закрито після повернення до частини.'),

        dict(id=case_ids[7], uid=unit1_id,    cby=officer1_id,
             year=2025, status='missing',
             name='Ільченко Денис Сергійович',     rank='Солдат',
             dob=date(2004, 1, 17), sign='Кіт',
             at=dt('2025-04-28 22:00:00+03'),
             place='Лиманський напрямок, переправа Р-3',
             circ='Зник під час переправи через річку в умовах сильного туману. Рятувальна операція тривала 6 годин.',
             contact='Рація змовкла о 22:20. Тіло не знайдено.'),

        dict(id=case_ids[8], uid=unit3_id,    cby=officer3_id,
             year=2025, status='searching',
             name='Марченко Віталій Анатолійович', rank='Прапорщик',
             dob=date(1986, 8, 25), sign='Скала',
             at=dt('2025-02-14 13:00:00+02'),
             place='Херсонський напрямок, острів Козачий',
             circ='Відряджений для коригування вогню. На точку призначення не прибув.',
             contact='Транспортний засіб знайдено покинутим. Сліди боротьби відсутні.'),
    ]

    for c in cases:
        conn.execute(text("""
            INSERT INTO cases (
                id, case_number, unit_id, created_by, status,
                person_full_name, person_rank, person_dob, person_call_sign,
                disappeared_at, disappeared_place, circumstances, last_contact_info
            ) VALUES (
                :id,
                (SELECT get_next_case_number(:year)),
                :uid, :cby, :status,
                :name, :rank, :dob, :sign,
                :at, :place, :circ, :contact
            )
        """), c)

    # ── Status history ────────────────────────────────────────────────────────
    histories = [
        dict(id=str(uuid4()), cid=case_ids[1], uid=officer1_id,
             os='missing', ns='searching', is_pub=True,
             comment='Опитано особовий склад, розпочато активний пошук.',
             at=dt('2025-01-18 14:00:00+02')),

        dict(id=str(uuid4()), cid=case_ids[2], uid=officer3_id,
             os='missing', ns='searching', is_pub=True,
             comment='Двоє бійців повернулись, повідомили про захоплення.',
             at=dt('2024-11-22 10:00:00+02')),
        dict(id=str(uuid4()), cid=case_ids[2], uid=admin_id,
             os='searching', ns='prisoner', is_pub=True,
             comment='Підтверджено перехопленою розвідкою. Внесено до реєстру полонених.',
             at=dt('2024-11-25 09:00:00+02')),

        dict(id=str(uuid4()), cid=case_ids[3], uid=officer2_id,
             os='missing', ns='searching', is_pub=True,
             comment='Піднято по тривозі весь особовий склад зони.',
             at=dt('2024-07-05 16:00:00+03')),
        dict(id=str(uuid4()), cid=case_ids[3], uid=admin_id,
             os='searching', ns='found_alive', is_pub=True,
             comment='Знайдений медиками в сусідньому батальйоні. Контужений, але живий.',
             at=dt('2024-07-07 11:30:00+03')),

        dict(id=str(uuid4()), cid=case_ids[4], uid=officer1_id,
             os='missing', ns='searching', is_pub=True,
             comment='Розпочато пошук у радіусі 5 км.',
             at=dt('2024-05-20 11:00:00+03')),
        dict(id=str(uuid4()), cid=case_ids[4], uid=admin_id,
             os='searching', ns='found_alive', is_pub=True,
             comment='Виявлений у польовому шпиталі м. Ізюм. Поранення ноги.',
             at=dt('2024-05-22 08:00:00+03')),
        dict(id=str(uuid4()), cid=case_ids[4], uid=admin_id,
             os='found_alive', ns='returned', is_pub=True,
             comment='Повернувся до підрозділу після лікування.',
             at=dt('2024-06-14 12:00:00+03')),

        dict(id=str(uuid4()), cid=case_ids[5], uid=officer3_id,
             os='missing', ns='searching', is_pub=False,
             comment='Оголошено пошукову операцію. Доступ до будівлі заблоковано.',
             at=dt('2024-04-03 18:00:00+03')),
        dict(id=str(uuid4()), cid=case_ids[5], uid=admin_id,
             os='searching', ns='confirmed_dead', is_pub=True,
             comment='За результатами ДНК-аналізу та свідчень — загиблий. Родина повідомлена.',
             at=dt('2024-05-15 10:00:00+03')),

        dict(id=str(uuid4()), cid=case_ids[6], uid=officer2_id,
             os='missing', ns='found_alive', is_pub=True,
             comment='Знайдений у цивільному шпиталі в Краматорську. Стан задовільний.',
             at=dt('2023-12-16 09:00:00+02')),
        dict(id=str(uuid4()), cid=case_ids[6], uid=officer2_id,
             os='found_alive', ns='returned', is_pub=True,
             comment='Повернувся до підрозділу.',
             at=dt('2023-12-17 15:00:00+02')),
        dict(id=str(uuid4()), cid=case_ids[6], uid=admin_id,
             os='returned', ns='closed', is_pub=False,
             comment='Справу закрито адміністративно.',
             at=dt('2023-12-20 09:00:00+02')),

        dict(id=str(uuid4()), cid=case_ids[8], uid=officer3_id,
             os='missing', ns='searching', is_pub=True,
             comment='Направлено запит до МККЧ та ТКГ. Ведеться агентурна перевірка.',
             at=dt('2025-02-15 08:00:00+02')),
    ]

    for h in histories:
        conn.execute(text("""
            INSERT INTO case_status_history
                (id, case_id, changed_by, old_status, new_status, comment, is_public, changed_at)
            VALUES (:id, :cid, :uid, :os, :ns, :comment, :is_pub, :at)
        """), h)

    # ── Family members ────────────────────────────────────────────────────────
    family = [
        dict(id=fam_ids[0], cid=case_ids[0], name='Бойко Наталія Іванівна',
             rel='мати',    email='boiko.family@test.com',      notify=True),
        dict(id=fam_ids[1], cid=case_ids[1], name='Гриценко Оксана Миколаївна',
             rel='дружина', email='grytsenko.family@test.com',  notify=True),
        dict(id=fam_ids[2], cid=case_ids[2], name='Ткаченко Людмила Василівна',
             rel='мати',    email='tkachenko.family@test.com',  notify=True),
        dict(id=fam_ids[3], cid=case_ids[4], name='Лисенко Ірина Олегівна',
             rel='дружина', email='lysenko.family@test.com',    notify=True),
        dict(id=fam_ids[4], cid=case_ids[5], name='Кравченко Тетяна Сергіївна',
             rel='дружина', email='kravchenko.family@test.com', notify=False),
    ]

    for f in family:
        conn.execute(text("""
            INSERT INTO family_members (id, case_id, full_name, relation, email, password_hash, notify_email)
            VALUES (:id, :cid, :name, :rel, :email, :ph, :notify)
        """), {**f, "ph": pwd.hash("Family1234!")})


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(text("""
        DELETE FROM family_members WHERE email IN (
            'boiko.family@test.com','grytsenko.family@test.com',
            'tkachenko.family@test.com','lysenko.family@test.com',
            'kravchenko.family@test.com'
        )
    """))
    conn.execute(text("""
        DELETE FROM cases WHERE person_full_name IN (
            'Бойко Олександр Петрович','Гриценко Дмитро Вікторович',
            'Ткаченко Роман Іванович','Панченко Сергій Олегович',
            'Лисенко Ігор Васильович','Кравченко Максим Олексійович',
            'Стець Юрій Богданович','Ільченко Денис Сергійович',
            'Марченко Віталій Анатолійович'
        )
    """))
    conn.execute(text("""
        DELETE FROM users WHERE email IN ('officer2@zsu.test','officer3@zsu.test')
    """))
    conn.execute(text("""
        DELETE FROM units WHERE code IN ('72-OMBr','3-OSHBn')
    """))
