from sqlalchemy import text

migration_id = "003"
migration_name = "add_user_native_language"


def run(connection):
    """
    Add native_language column to users table, drop full_name column,
    and make email nullable.
    """
    migrated = False

    # Add native_language if it doesn't exist
    result = connection.execute(text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name='users' AND column_name='native_language'"
    ))
    if result.rowcount == 0:
        print(f"Running migration {migration_id}: adding 'native_language' to users")
        connection.execute(text(
            "ALTER TABLE users ADD COLUMN native_language VARCHAR NULL"
        ))
        migrated = True
    else:
        print(f"Migration {migration_id}: Column 'native_language' already exists. Skipping.")

    # Drop full_name if it still exists
    result = connection.execute(text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name='users' AND column_name='full_name'"
    ))
    if result.rowcount != 0:
        print(f"Running migration {migration_id}: dropping 'full_name' from users")
        connection.execute(text("ALTER TABLE users DROP COLUMN full_name"))
        migrated = True
    else:
        print(f"Migration {migration_id}: Column 'full_name' already removed. Skipping.")

    # Make email nullable if it isn't already
    result = connection.execute(text(
        "SELECT is_nullable FROM information_schema.columns "
        "WHERE table_name='users' AND column_name='email'"
    ))
    row = result.fetchone()
    if row and row[0] == 'NO':
        print(f"Running migration {migration_id}: making 'email' nullable on users")
        connection.execute(text("ALTER TABLE users ALTER COLUMN email DROP NOT NULL"))
        migrated = True
    else:
        print(f"Migration {migration_id}: Column 'email' already nullable. Skipping.")

    if migrated:
        connection.commit()
        print(f"Migration {migration_id} completed successfully!")

    return migrated
