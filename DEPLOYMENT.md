# Voice Note Taking App - Deployment Guide

This guide explains how to deploy the Voice Note Taking App with optional SSL/TLS support.

## Quick Start

### Using the Setup Script (Recommended)

The easiest way to deploy the application is using the interactive setup script:

```bash
# On Linux/macOS
./setup.sh

# On Windows (using Git Bash or WSL)
bash setup.sh
```

The script will prompt you for:
- Domain name (use `localhost` for local development)
- Whether to enable SSL/TLS (HTTPS)
- SSL certificate paths (if SSL is enabled)
- Port configurations
- Database settings

### Manual Setup

If you prefer to configure manually, create a `.env` file with your settings:

```bash
# Frontend Configuration
SSL_ENABLED=false
DOMAIN_NAME=localhost
FRONTEND_HTTP_PORT=8080
FRONTEND_HTTPS_PORT=8443

# Backend Configuration
SERVER_PORT=9500
SERVER_HOST=0.0.0.0

# Database Configuration
POSTGRES_PORT=6432
POSTGRES_USER=archeonotes
POSTGRES_PASSWORD=secret
POSTGRES_DB=archeonotes
DATABASE_NAME=archeonotes.db
```

Then start the application:

```bash
docker compose up --build -d
```

## SSL/TLS Configuration

### Automated Let's Encrypt Setup (Recommended for Production)

The application includes an automated Let's Encrypt SSL setup script:

```bash
# Interactive setup (recommended)
./setup.sh
# When prompted, choose to enable SSL and use the Let's Encrypt automation

# Or run SSL setup directly
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e your@email.com
```

The script will:
1. **Install certbot** (if not already installed)
2. **Obtain SSL certificates** from Let's Encrypt
3. **Configure auto-renewal** (runs weekly via cron)
4. **Update your .env configuration** automatically
5. **Start the application** with SSL enabled

### Manual SSL Setup

If you prefer to use existing certificates:

1. **Place Certificates**: Put your certificates in a directory (e.g., `./certs/`)
   - `fullchain.pem` (or `certificate.pem`)
   - `privkey.pem` (or `private.key`)
2. **Run Setup**: Use the setup script and enable SSL when prompted
3. **Configure Domain**: Set your actual domain name

### For Local Development

For local development, you can:
- Use HTTP only (recommended for development)
- Generate self-signed certificates for testing HTTPS

## Architecture

The application uses a multi-stage Docker build:

1. **Build Stage**: Compiles the React frontend using Node.js
2. **Production Stage**: Serves the built frontend using nginx
3. **Configuration**: nginx switches between HTTP and HTTPS based on environment variables

## Ports

| Service    | Default HTTP Port | Default HTTPS Port |
|------------|-------------------|--------------------|
| Frontend   | 8080              | 8443               |
| Backend    | 9500              | -                  |
| PostgreSQL | 6432              | -                  |

## Environment Variables

| Variable               | Description                        | Default     |
|------------------------|------------------------------------|-------------|
| `SSL_ENABLED`          | Enable HTTPS                       | `false`     |
| `DOMAIN_NAME`          | Domain name for the application    | `localhost` |
| `FRONTEND_HTTP_PORT`   | HTTP port for frontend             | `8080`      |
| `FRONTEND_HTTPS_PORT`  | HTTPS port for frontend            | `8443`      |
| `SSL_CERT_PATH`        | Path to SSL certificates           | `./certs`   |
| `SSL_EMAIL`            | Email for Let's Encrypt            | -           |
| `SERVER_PORT`          | Backend server port                | `9500`      |
| `SERVER_HOST`          | Backend server host                | `0.0.0.0`   |
| `POSTGRES_PORT`        | PostgreSQL port                    | `6432`      |
| `POSTGRES_USER`        | PostgreSQL username                | `archeonotes` |
| `POSTGRES_PASSWORD`    | PostgreSQL password                | `secret`    |
| `POSTGRES_DB`          | PostgreSQL database name           | `archeonotes` |
| `DATABASE_NAME`        | Database file name                 | `archeonotes.db` |

## Commands

```bash
# Interactive setup (recommended)
./setup.sh

# Manual start
docker compose up --build -d

# SSL setup (production)
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e your@email.com

# View logs
docker compose logs -f

# Stop the application
docker compose down

# Restart with rebuild
docker compose up --build -d

# View specific service logs
docker compose logs -f frontend
docker compose logs -f backend

# Test SSL renewal
sudo /usr/local/bin/renew-voice-app-ssl.sh

# Monitor SSL renewal logs
tail -f /var/log/letsencrypt-renewal.log

# Backup operations (see Backup & Restore section)
./backup-restore.sh backup              # Create timestamped backup
./backup-restore.sh backup before-upgrade # Create named backup
./backup-restore.sh list                 # List available backups
./backup-restore.sh restore backup_name  # Restore from backup
./backup-restore.sh cleanup             # Remove old backups
```

## Backup & Restore

The application includes a comprehensive backup and restore system for data protection.

### Using the Backup Script

The `backup-restore.sh` script provides easy backup and restore operations:

```bash
# Create a backup (with timestamp)
./backup-restore.sh backup

# Create a named backup (e.g., before updates)
./backup-restore.sh backup before-upgrade

# List all available backups
./backup-restore.sh list

# Restore from a specific backup
./backup-restore.sh restore 20231225_120000

# Clean up old backups (older than 30 days)
./backup-restore.sh cleanup
```

### What Gets Backed Up

The script creates three types of backups:

1. **Database Backup**: PostgreSQL dump (`.sql` file)
2. **Files Backup**: Uploaded files from `backend/uploads/` (`.tar.gz` file)
3. **Volume Backup**: Raw Docker volume backup (`.tar.gz` file)

### Automated Backups (Recommended for Production)

Set up automated daily backups using cron jobs:

```bash
# Edit crontab
crontab -e

# Add these lines for automated backups:

# Daily backup at 2:00 AM
0 2 * * * cd /path/to/voice-note-taking-app && ./backup-restore.sh backup >/dev/null 2>&1

# Weekly cleanup at 3:00 AM on Sundays (removes backups older than 30 days)
0 3 * * 0 cd /path/to/voice-note-taking-app && ./backup-restore.sh cleanup >/dev/null 2>&1

# Optional: Monthly named backup on 1st of each month at 1:00 AM
0 1 1 * * cd /path/to/voice-note-taking-app && ./backup-restore.sh backup monthly-$(date +\%Y\%m) >/dev/null 2>&1
```

**Example with logging:**

```bash
# Add these lines to crontab for backups with logging:

# Daily backup at 2:00 AM with logging
0 2 * * * cd /path/to/voice-note-taking-app && ./backup-restore.sh backup >> /var/log/voice-app-backup.log 2>&1

# Weekly cleanup with logging
0 3 * * 0 cd /path/to/voice-note-taking-app && ./backup-restore.sh cleanup >> /var/log/voice-app-backup.log 2>&1
```

### Backup Storage

- **Location**: All backups are stored in the `./backups/` directory
- **Naming**: Files are named with timestamps (e.g., `db_backup_20231225_120000.sql`)
- **Retention**: Automated cleanup removes backups older than 30 days
- **Size**: Backup sizes are displayed when created and listed

### Restore Process

When restoring:

1. **Safety Check**: The script asks for confirmation before overwriting existing data
2. **Database**: Drops and recreates the database, then imports the backup
3. **Files**: Replaces the uploads directory with backed-up files
4. **Restart**: Automatically restarts Docker containers after restore

### Backup Best Practices

1. **Test Restores**: Regularly test backup restoration in a staging environment
2. **Off-site Storage**: Copy important backups to off-site storage (AWS S3, etc.)
3. **Monitor Space**: Monitor disk space in the backups directory
4. **Pre-Update Backups**: Always create a backup before system updates
5. **Documentation**: Keep notes about what each named backup contains

### Manual Backup Commands

If you prefer manual database operations:

```bash
# Manual database backup
docker compose exec -T db pg_dump -U archeonotes -d archeonotes > manual_backup.sql

# Manual database restore
docker compose exec -T db psql -U archeonotes -d postgres -c "DROP DATABASE IF EXISTS archeonotes;"
docker compose exec -T db psql -U archeonotes -d postgres -c "CREATE DATABASE archeonotes;"
docker compose exec -T db psql -U archeonotes -d archeonotes < manual_backup.sql
```

## Troubleshooting

### SSL Certificate Issues

If you encounter SSL certificate issues:

1. **Check Certificate Files**: Ensure `fullchain.pem` and `privkey.pem` exist in the certificate directory
2. **Check Permissions**: Make sure the certificate files are readable
3. **Check Paths**: Verify the `SSL_CERT_PATH` points to the correct directory
4. **Domain Requirements**: Let's Encrypt requires a real domain (not localhost) and DNS pointing to your server
5. **Test Locally**: Try with `SSL_ENABLED=false` first
6. **Check Renewal**: Verify auto-renewal with `sudo /usr/local/bin/renew-voice-app-ssl.sh`

### Let's Encrypt Issues

Common Let's Encrypt problems:

- **Domain not pointing to server**: Ensure DNS A record points to your server's IP
- **Port 80 blocked**: Let's Encrypt needs port 80 accessible during certificate issuance
- **Rate limits**: Let's Encrypt has rate limits (5 certificates per domain per week)
- **Email required**: Valid email address is required for Let's Encrypt registration

### Port Conflicts

If you get port conflicts:

1. **Check Running Services**: Use `docker ps` to see what's using the ports
2. **Change Ports**: Modify the ports in your `.env` file
3. **Stop Conflicting Services**: Stop other services using the same ports

### Build Issues

If the Docker build fails:

1. **Check Docker**: Ensure Docker is running and up to date
2. **Clean Build**: Try `docker compose build --no-cache`
3. **Check Node Version**: The build uses Node.js 22, ensure compatibility

## Production Considerations

### Security
- **SSL/TLS**: Always use HTTPS in production (automated with Let's Encrypt)
- **Environment Variables**: Use Docker secrets or external configuration for sensitive data
- **Database Security**: Change default PostgreSQL passwords
- **Firewall**: Configure firewall to only allow necessary ports

### Scaling & Performance
- **Reverse Proxy**: Consider using a reverse proxy (nginx, Traefik) for load balancing
- **SSL Termination**: SSL can be terminated at the reverse proxy level
- **CDN**: Use a CDN for static assets in production
- **Database**: Consider PostgreSQL connection pooling for high traffic

### Monitoring & Maintenance
- **Monitoring**: Add monitoring and logging for production deployments
- **Backups**: Set up database backups for PostgreSQL (see Backup & Restore section)
- **SSL Monitoring**: Monitor SSL certificate expiration (auto-renewal should handle this)
- **Health Checks**: Use the `/health` endpoint for monitoring
- **Log Rotation**: Configure log rotation for Docker logs

### Deployment Strategies
- **Domain Setup**: Ensure DNS A record points to your server before SSL setup
- **Staging Environment**: Test deployments in a staging environment first
- **Zero-Downtime**: Use `docker compose up -d` for zero-downtime deployments
- **Rollback**: Keep previous images for quick rollback if needed

## Quick Reference

### Local Development
```bash
./setup.sh
# Choose localhost domain and HTTP only
```

### Production Deployment
```bash
# Step 1: Point your domain's DNS to the server
# Step 2: Run setup
./setup.sh
# Choose your domain and enable SSL with Let's Encrypt automation

# Or manually:
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e admin@yourdomain.com
```

### File Structure
```
voice-note-taking-app/
├── setup.sh                    # Interactive setup script
├── scripts/ssl-setup.sh        # Let's Encrypt automation
├── docker-compose.yml          # Docker services
├── .env                        # Environment configuration
├── certs/                      # SSL certificates (auto-created)
├── frontend/
│   ├── Dockerfile              # Multi-stage build
│   ├── nginx.conf              # HTTP configuration
│   ├── nginx-ssl.conf          # HTTPS configuration
│   └── switch-config.sh        # Runtime config switcher
└── backend/
    └── Dockerfile              # Backend container
```

### Default URLs
- **Local HTTP**: http://localhost:8080
- **Production HTTP**: http://yourdomain.com:8080 (redirects to HTTPS)
- **Production HTTPS**: https://yourdomain.com:8443
- **Backend API**: http://localhost:9500
- **Health Check**: http://localhost:8080/health 