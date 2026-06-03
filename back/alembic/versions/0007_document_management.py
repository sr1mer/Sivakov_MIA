"""document_templates and legislation_links tables with seed data

Revision ID: 0007
Revises: 0006
Create Date: 2026-05-25
"""

from typing import Sequence, Union
from uuid import uuid4

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0007"
down_revision: Union[str, None] = "0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "document_templates",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("description", sa.String(1000), nullable=False, server_default=""),
        sa.Column("sort_order", sa.Integer, nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "document_template_pages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "template_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("document_templates.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("page_order", sa.Integer, nullable=False, server_default="0"),
    )
    op.create_index("ix_doc_template_pages_template_id", "document_template_pages", ["template_id"])

    op.create_table(
        "legislation_links",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("title", sa.String(500), nullable=False),
        sa.Column("description", sa.String(1000), nullable=False, server_default=""),
        sa.Column("url", sa.String(2000), nullable=False),
        sa.Column("sort_order", sa.Integer, nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # ── Seed: document templates ─────────────────────────────────────────────
    conn = op.get_bind()

    templates = [
        (str(uuid4()), "Сповіщення сімʼї",
         "Офіційне повідомлення від Районного територіального центру комплектування про зникнення безвісти військовослужбовця",
         0, ["spovishchennia-simi.jpg"]),
        (str(uuid4()), "Акт службового розслідування",
         "Трьохсторінковий акт, що встановлює обставини зникнення та містить висновки комісії. Затверджується командиром в/ч",
         1, ["akt-rozsliduvannia-1.jpg", "akt-rozsliduvannia-2.jpg", "akt-rozsliduvannia-3.jpg"]),
        (str(uuid4()), "Витяг з Наказу командира",
         "Витяг з наказу командира військової частини по стройовій частині щодо включення до особового складу",
         2, ["vytiah-z-nakazu.jpg"]),
        (str(uuid4()), "Витяг з Журналу ведення бойових дій",
         "Офіційний витяг із журналу в/ч, що фіксує факт і обставини зникнення під час виконання бойового завдання",
         3, ["vytiah-z-zhurnalu.jpg"]),
        (str(uuid4()), "Довідка про участь у заходах оборони",
         "Довідка МО України про безпосередню участь особи у заходах, необхідних для забезпечення оборони держави. Підстава для надання статусу УБД",
         4, ["dovidka-uchast-oborona.jpg"]),
    ]

    for tmpl_id, title, description, order, pages in templates:
        conn.execute(sa.text("""
            INSERT INTO document_templates (id, title, description, sort_order, is_active)
            VALUES (:id, :title, :description, :order, true)
        """), {"id": tmpl_id, "title": title, "description": description, "order": order})

        for page_order, filename in enumerate(pages):
            conn.execute(sa.text("""
                INSERT INTO document_template_pages (id, template_id, filename, page_order)
                VALUES (:id, :tmpl_id, :filename, :page_order)
            """), {"id": str(uuid4()), "tmpl_id": tmpl_id,
                   "filename": filename, "page_order": page_order})

    # ── Seed: legislation links ───────────────────────────────────────────────
    legislation = [
        (str(uuid4()), 'Закон України "Про правовий статус осіб, зниклих безвісти за особливих обставин"',
         "Визначає правовий статус, порядок визнання зниклими безвісти, права сімей та порядок виплат",
         "https://zakon.rada.gov.ua/laws/show/583-19", 0),
        (str(uuid4()), 'Закон України "Про соціальний і правовий захист військовослужбовців та членів їх сімей"',
         "Встановлює пільги, виплати та гарантії для сімей військовослужбовців, у т.ч. зниклих безвісти",
         "https://zakon.rada.gov.ua/laws/show/2011-12", 1),
        (str(uuid4()), "Постанова КМ України від 30.11.2016 №884",
         "Про затвердження порядку виплати грошового забезпечення сімʼям військовослужбовців, захоплених у полон або заручниками, а також інтернованих у нейтральних державах або безвісно відсутніх",
         "https://zakon.rada.gov.ua/laws/show/884-2016-%D0%BF", 2),
        (str(uuid4()), "Постанова КМ України від 29.04.2022 №511",
         "Деякі питання виконання Закону України «Про правовий статус осіб, зниклих безвісти за особливих обставин»",
         "https://zakon.rada.gov.ua/laws/show/511-2022-%D0%BF", 3),
        (str(uuid4()), "Наказ МО України від 21.11.2017 №608",
         "Порядок проведення службового розслідування у Збройних Силах України (зареєстровано в Мін'юсті 13.12.2017 за №1503/31371)",
         "https://zakon.rada.gov.ua/laws/show/z1503-17", 4),
    ]

    for leg_id, title, description, url, order in legislation:
        conn.execute(sa.text("""
            INSERT INTO legislation_links (id, title, description, url, sort_order, is_active)
            VALUES (:id, :title, :description, :url, :order, true)
        """), {"id": leg_id, "title": title, "description": description,
               "url": url, "order": order})


def downgrade() -> None:
    op.drop_table("legislation_links")
    op.drop_index("ix_doc_template_pages_template_id", table_name="document_template_pages")
    op.drop_table("document_template_pages")
    op.drop_table("document_templates")
