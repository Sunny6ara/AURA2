from sqlalchemy import create_engine, inspect, select, text
from app.config import settings
from app.database import Base, engine
import app.models

SQLITE_URL = "sqlite:///./aura.db"
source_engine = create_engine(SQLITE_URL)

tables = Base.metadata.sorted_tables

try:
    source_inspector = inspect(source_engine)
    target_inspector = inspect(engine)

    source_names = set(source_inspector.get_table_names())
    target_names = set(target_inspector.get_table_names())

    expected_names = {table.name for table in tables}

    if not expected_names.issubset(source_names):
        raise RuntimeError(
            f"Missing SQLite tables: {expected_names - source_names}"
        )

    if not expected_names.issubset(target_names):
        raise RuntimeError(
            f"Missing PostgreSQL tables: {expected_names - target_names}"
        )

    print("Checking that Neon tables are empty...")

    with engine.connect() as conn:
        nonempty = []
        for table in tables:
            count = conn.execute(
                select(text("COUNT(*)")).select_from(table)
            ).scalar_one()
            if count != 0:
                nonempty.append(table.name)

    if nonempty:
        raise RuntimeError(
            f"Migration stopped. These Neon tables are not empty: {nonempty}"
        )

    print("Neon tables are empty.")
    print("Starting SQLite to PostgreSQL migration...\n")

    counts = {}

    with source_engine.connect() as source, engine.begin() as target:
        for table in tables:
            rows = source.execute(select(table)).mappings()
            total = 0

            while True:
                batch = rows.fetchmany(500)
                if not batch:
                    break

                target.execute(table.insert(), [dict(row) for row in batch])
                total += len(batch)

            counts[table.name] = total
            print(f"Migrated {table.name}: {total} records")

        print("\nUpdating PostgreSQL ID sequences...")

        for table in tables:
            pk = list(table.primary_key.columns)

            if len(pk) != 1:
                continue

            column = pk[0]

            if column.name != "id":
                continue

            if not column.type.python_type is int:
                continue

            preparer = engine.dialect.identifier_preparer
            quoted_table = preparer.quote(table.name)

            target.execute(
                text(f"""
                    SELECT setval(
                        pg_get_serial_sequence(
                            :qualified_table, :column_name
                        ),
                        COALESCE(MAX({preparer.quote(column.name)}), 1),
                        COUNT(*) > 0
                    )
                    FROM {quoted_table}
                """),
                {
                    "qualified_table": f"public.{table.name}",
                    "column_name": column.name,
                },
            )

    print("\nVERIFYING POSTGRESQL RECORD COUNTS")

    with engine.connect() as conn:
        for table in tables:
            actual = conn.execute(
                select(text("COUNT(*)")).select_from(table)
            ).scalar_one()

            expected = counts[table.name]
            status = "PASS" if actual == expected else "FAIL"

            print(
                f"{table.name}: SQLite={expected}, "
                f"PostgreSQL={actual} [{status}]"
            )

            if actual != expected:
                raise RuntimeError(
                    f"Record count mismatch in {table.name}"
                )

    print("\nMIGRATION COMPLETED SUCCESSFULLY.")

except Exception:
    print("\nMIGRATION FAILED. Review the error above.")
    raise

finally:
    source_engine.dispose()
    engine.dispose()
