from sqlalchemy import text

# Migration metadata
migration_id = "002"
migration_name = "add_annotated_columns"

def run(connection):
    """
    Add annotated_description and annotated_interpretation columns to context_sheets table
    """
    migrated = False

    # Add annotated_description if it doesn't exist
    result = connection.execute(text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name='context_sheets' AND column_name='annotated_description'"
    ))
    if result.rowcount == 0:
        print(f"Running migration {migration_id}: adding 'annotated_description'")
        connection.execute(text(
            "ALTER TABLE context_sheets ADD COLUMN annotated_description TEXT NULL"
        ))
        migrated = True
    else:
        print(f"Migration {migration_id}: Column 'annotated_description' already exists. Skipping.")

    # Add annotated_interpretation if it doesn't exist
    result = connection.execute(text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name='context_sheets' AND column_name='annotated_interpretation'"
    ))
    if result.rowcount == 0:
        print(f"Running migration {migration_id}: adding 'annotated_interpretation'")
        connection.execute(text(
            "ALTER TABLE context_sheets ADD COLUMN annotated_interpretation TEXT NULL"
        ))
        migrated = True
    else:
        print(f"Migration {migration_id}: Column 'annotated_interpretation' already exists. Skipping.")

    if migrated:
        connection.commit()
        print(f"Migration {migration_id} completed successfully!")

    return migrated
