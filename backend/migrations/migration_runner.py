import os
import importlib
import pkgutil
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Database connection parameters (same as in server.py)
DATABASE_URL = (
    f"postgresql://{os.getenv('POSTGRES_USER', 'archeonotes')}:"
    f"{os.getenv('POSTGRES_PASSWORD', 'secret')}@db:"
    f"{os.getenv('POSTGRES_PORT', '5432')}/"
    f"{os.getenv('POSTGRES_DB', 'archeonotes')}"
)

def run_migrations():
    """
    Run all migrations in the migrations package
    """
    # Create engine
    engine = create_engine(DATABASE_URL)
    
    # Create migrations table if it doesn't exist
    with engine.connect() as connection:
        connection.execute(text("""
            CREATE TABLE IF NOT EXISTS migrations (
                id VARCHAR(10) PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """))
        connection.commit()
        
        # Get all migration modules
        import migrations
        migration_modules = []
        
        for _, name, _ in pkgutil.iter_modules(migrations.__path__):
            if name.startswith('__') or name == 'migration_runner':
                continue
                
            # Import the migration module
            module = importlib.import_module(f'migrations.{name}')
            migration_modules.append((module.migration_id, module.migration_name, module))
        
        # Sort migrations by ID
        migration_modules.sort(key=lambda x: x[0])
        
        # Run each migration if it hasn't been applied yet
        for migration_id, migration_name, module in migration_modules:
            # Check if migration has already been applied
            result = connection.execute(text(
                "SELECT id FROM migrations WHERE id = :id"
            ), {"id": migration_id})
            
            if result.rowcount == 0:
                # Run the migration
                if module.run(connection):
                    # Record the migration
                    connection.execute(text(
                        "INSERT INTO migrations (id, name) VALUES (:id, :name)"
                    ), {"id": migration_id, "name": migration_name})
                    connection.commit()
            else:
                print(f"Migration {migration_id} already applied. Skipping.")

if __name__ == "__main__":
    run_migrations()
