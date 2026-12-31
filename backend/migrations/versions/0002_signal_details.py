"""signal category and explanation; feedback label genuine

Revision ID: 0002_signal_details
Revises: 0001_initial
Create Date: 2026-12-31 00:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_signal_details"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "scan_signals",
        sa.Column("category", sa.String(40), nullable=False, server_default="General"),
    )
    op.add_column(
        "scan_signals",
        sa.Column("explanation", sa.Text(), nullable=False, server_default=""),
    )
    op.execute("UPDATE feedback SET label = 'genuine' WHERE label = 'safe'")
    with op.batch_alter_table("feedback") as batch:
        batch.drop_constraint("ck_feedback_label", type_="check")
        batch.create_check_constraint("ck_feedback_label", "label IN ('scam', 'genuine', 'unsure')")


def downgrade() -> None:
    op.execute("UPDATE feedback SET label = 'safe' WHERE label = 'genuine'")
    with op.batch_alter_table("feedback") as batch:
        batch.drop_constraint("ck_feedback_label", type_="check")
        batch.create_check_constraint("ck_feedback_label", "label IN ('scam', 'safe', 'unsure')")
    op.drop_column("scan_signals", "explanation")
    op.drop_column("scan_signals", "category")
