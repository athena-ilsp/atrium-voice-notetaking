from sqlalchemy import text

# Migration metadata
migration_id = "001"
migration_name = "add_interpretation_column"

def run(connection):
    """
    Add interpretation column to context_sheets table
    """
    # Check if the column already exists
    result = connection.execute(text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name='context_sheets' AND column_name='interpretation'"
    ))
    
    # If the column doesn't exist, add it
    if result.rowcount == 0:
        print(f"Running migration {migration_id}: {migration_name}")
        connection.execute(text(
            "ALTER TABLE context_sheets ADD COLUMN interpretation VARCHAR NULL"
        ))
        connection.commit()
        print(f"Migration {migration_id} completed successfully!")
        return True
    else:
        print(f"Migration {migration_id}: Column 'interpretation' already exists. Skipping.")
        return False
