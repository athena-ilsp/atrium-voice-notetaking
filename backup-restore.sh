#!/bin/bash

# Voice Note Taking App - Backup and Restore Script
# Usage: ./backup-restore.sh [backup|restore|list] [backup-name]

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

BACKUP_DIR="./backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
PROJECT_NAME="voice-note-taking-app"

# Ensure backup directory exists
mkdir -p "$BACKUP_DIR"

show_usage() {
    echo "Usage: $0 [backup|restore|list|cleanup] [backup-name]"
    echo ""
    echo "Commands:"
    echo "  backup [name]     - Create a backup (optional custom name)"
    echo "  restore <name>    - Restore from backup"
    echo "  list             - List available backups"
    echo "  cleanup          - Remove backups older than 30 days"
    echo ""
    echo "Examples:"
    echo "  $0 backup                    # Create timestamped backup"
    echo "  $0 backup before-upgrade     # Create named backup"
    echo "  $0 restore 20231225_120000   # Restore specific backup"
    echo "  $0 list                      # Show available backups"
}

# Function to create database dump backup
backup_database() {
    local backup_name="${1:-$TIMESTAMP}"
    local backup_file="$BACKUP_DIR/db_backup_${backup_name}.sql"
    
    echo -e "${BLUE}📦 Creating database backup: $backup_name${NC}"
    
    # Check if containers are running
    if ! docker compose ps | grep -q "archeonotes_backend.*Up"; then
        echo -e "${RED}❌ Containers are not running. Starting them...${NC}"
        docker compose up -d
        sleep 10
    fi
    
    # Create database dump
    docker compose exec -T db pg_dump -U archeonotes -d archeonotes > "$backup_file"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Database backup created: $backup_file${NC}"
        echo -e "${YELLOW}📊 Backup size: $(du -h "$backup_file" | cut -f1)${NC}"
    else
        echo -e "${RED}❌ Database backup failed${NC}"
        exit 1
    fi
}

# Function to backup uploaded files
# Audio files are stored in ./uploads/ (bind-mounted into the container at /app/uploads).
backup_files() {
    local backup_name="${1:-$TIMESTAMP}"
    local files_backup="$BACKUP_DIR/files_backup_${backup_name}.tar.gz"
    
    echo -e "${BLUE}📁 Creating audio files backup: $backup_name${NC}"
    
    if [ ! -d "./uploads" ] || [ -z "$(ls -A ./uploads 2>/dev/null)" ]; then
        echo -e "${YELLOW}⚠️  No uploads directory or it is empty, skipping audio files backup${NC}"
        return 0
    fi
    
    tar -czf "$files_backup" -C . uploads/
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Audio files backup created: $files_backup${NC}"
        echo -e "${YELLOW}📊 Backup size: $(du -h "$files_backup" | cut -f1)${NC}"
    else
        echo -e "${RED}❌ Audio files backup failed${NC}"
        exit 1
    fi
}

# Function to create volume backup
backup_volume() {
    local backup_name="${1:-$TIMESTAMP}"
    local volume_backup="$BACKUP_DIR/volume_backup_${backup_name}.tar.gz"
    
    echo -e "${BLUE}💾 Creating volume backup: $backup_name${NC}"
    
    # Create volume backup using temporary container
    docker run --rm \
        -v "${PROJECT_NAME}_postgres_data:/data:ro" \
        -v "$(pwd)/$BACKUP_DIR:/backup" \
        alpine tar -czf "/backup/volume_backup_${backup_name}.tar.gz" -C /data .
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Volume backup created: $volume_backup${NC}"
        echo -e "${YELLOW}📊 Volume backup size: $(du -h "$volume_backup" | cut -f1)${NC}"
    else
        echo -e "${RED}❌ Volume backup failed${NC}"
        exit 1
    fi
}

# Function to restore database
restore_database() {
    local backup_name="$1"
    local backup_file="$BACKUP_DIR/db_backup_${backup_name}.sql"
    
    if [ ! -f "$backup_file" ]; then
        echo -e "${RED}❌ Backup file not found: $backup_file${NC}"
        exit 1
    fi
    
    echo -e "${YELLOW}⚠️  This will REPLACE all current database data!${NC}"
    read -p "Are you sure you want to continue? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${RED}Restore cancelled${NC}"
        exit 1
    fi
    
    echo -e "${BLUE}🔄 Restoring database from: $backup_name${NC}"
    
    # Ensure containers are running
    docker compose up -d db
    sleep 5
    
    # Drop and recreate database
    docker compose exec -T db psql -U archeonotes -d postgres -c "DROP DATABASE IF EXISTS archeonotes;"
    docker compose exec -T db psql -U archeonotes -d postgres -c "CREATE DATABASE archeonotes;"
    
    # Restore from backup
    docker compose exec -T db psql -U archeonotes -d archeonotes < "$backup_file"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Database restored successfully${NC}"
    else
        echo -e "${RED}❌ Database restore failed${NC}"
        exit 1
    fi
}

# Function to restore files
# Audio files are restored into ./uploads/ (bind-mounted into the container at /app/uploads).
restore_files() {
    local backup_name="$1"
    local files_backup="$BACKUP_DIR/files_backup_${backup_name}.tar.gz"
    
    if [ ! -f "$files_backup" ]; then
        echo -e "${YELLOW}⚠️  Audio files backup not found: $files_backup, skipping${NC}"
        return 0
    fi
    
    echo -e "${BLUE}📁 Restoring audio files from: $backup_name${NC}"
    
    rm -rf ./uploads
    tar -xzf "$files_backup" -C .
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Audio files restored successfully${NC}"
    else
        echo -e "${RED}❌ Audio files restore failed${NC}"
        exit 1
    fi
}

# Function to list backups
list_backups() {
    echo -e "${BLUE}📋 Available backups:${NC}"
    echo "===================="
    
    if [ ! -d "$BACKUP_DIR" ] || [ -z "$(ls -A "$BACKUP_DIR" 2>/dev/null)" ]; then
        echo -e "${YELLOW}No backups found${NC}"
        return 0
    fi
    
    # Group backups by timestamp/name
    for backup in $(ls "$BACKUP_DIR"/db_backup_*.sql 2>/dev/null | sed 's/.*db_backup_\(.*\)\.sql/\1/' | sort -r); do
        echo ""
        echo -e "${GREEN}📦 Backup: $backup${NC}"
        
        # Check what files exist for this backup
        db_file="$BACKUP_DIR/db_backup_${backup}.sql"
        files_file="$BACKUP_DIR/files_backup_${backup}.tar.gz"
        volume_file="$BACKUP_DIR/volume_backup_${backup}.tar.gz"
        
        if [ -f "$db_file" ]; then
            echo "  🗄️  Database: $(du -h "$db_file" | cut -f1) ($(date -r "$db_file" '+%Y-%m-%d %H:%M:%S'))"
        fi
        
        if [ -f "$files_file" ]; then
            echo "  📁 Files: $(du -h "$files_file" | cut -f1) ($(date -r "$files_file" '+%Y-%m-%d %H:%M:%S'))"
        fi
        
        if [ -f "$volume_file" ]; then
            echo "  💾 Volume: $(du -h "$volume_file" | cut -f1) ($(date -r "$volume_file" '+%Y-%m-%d %H:%M:%S'))"
        fi
    done
    
    echo ""
    echo -e "${YELLOW}💾 Total backup size: $(du -sh "$BACKUP_DIR" | cut -f1)${NC}"
}

# Function to cleanup old backups
cleanup_backups() {
    echo -e "${BLUE}🧹 Cleaning up backups older than 30 days...${NC}"
    
    find "$BACKUP_DIR" -name "*backup_*.sql" -mtime +30 -delete
    find "$BACKUP_DIR" -name "*backup_*.tar.gz" -mtime +30 -delete
    
    echo -e "${GREEN}✅ Cleanup complete${NC}"
}

# Main execution
main() {
    case "${1:-}" in
        "backup")
            backup_database "$2"
            backup_files "$2"
            backup_volume "$2"
            echo ""
            echo -e "${GREEN}🎉 Complete backup finished!${NC}"
            ;;
        "restore")
            if [ -z "$2" ]; then
                echo -e "${RED}❌ Please specify backup name${NC}"
                show_usage
                exit 1
            fi
            restore_database "$2"
            restore_files "$2"
            echo ""
            echo -e "${GREEN}🎉 Restore complete! Restarting containers...${NC}"
            docker compose restart
            ;;
        "list")
            list_backups
            ;;
        "cleanup")
            cleanup_backups
            ;;
        *)
            show_usage
            exit 1
            ;;
    esac
}

main "$@" 