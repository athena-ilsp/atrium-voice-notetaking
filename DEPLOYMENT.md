# Voice Note Taking App - Deployment Guide

This guide explains how to deploy the Voice Note Taking App with optional SSL/TLS support.

## Quick Start

### Using the Setup Script (Recommended)

The easiest way to deploy the application is using the interactive setup script:

```bash
# On Linux/macOS/Git Bash
./setup.sh

# On Windows (using Git Bash or WSL)
bash setup.sh
```

The script will prompt you for:
- Domain name (use `localhost` for local development)
- Whether to enable SSL/TLS (HTTPS)
- SSL certificate options (containerized Let's Encrypt recommended)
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

### ⭐ Containerized Let's Encrypt Setup (Recommended for Production)

**NEW**: The application now includes a fully containerized SSL setup that runs entirely within Docker containers:

```bash
# Interactive setup (recommended)
./setup.sh
# When prompted, choose to enable SSL and use the containerized Let's Encrypt automation

# Or run SSL setup directly
./scripts/ssl-setup-containerized.sh -d yourdomain.com -e your@email.com
```

**Benefits of the containerized approach:**
- ✅ **No host dependencies** - No need to install certbot on the host system
- ✅ **No root access required** - Runs entirely in containers
- ✅ **Better security** - Isolated certificate management
- ✅ **Easier deployment** - Works in any Docker environment
- ✅ **Auto-renewal built-in** - Handles certificate renewal automatically
- ✅ **Cloud-friendly** - Perfect for containerized deployments

The containerized script will:
1. **Start the application in HTTP mode** for initial certificate validation
2. **Use webroot challenge method** (no need to stop containers)
3. **Obtain SSL certificates** using the official certbot container
4. **Configure auto-renewal** within the certbot container
5. **Restart the application** with SSL enabled

### Legacy Host-Based Let's Encrypt Setup

⚠️ **Legacy Option**: The old host-based SSL setup is still available but not recommended:

```bash
# Legacy approach (requires sudo and host-level certbot installation)
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e your@email.com
```

**Limitations of the legacy approach:**
- ❌ Requires installing certbot on host system
- ❌ Needs root/sudo access
- ❌ Uses standalone mode (requires stopping containers)
- ❌ Sets up host-level cron jobs
- ❌ More complex in containerized environments

### Manual SSL Setup

If you prefer to use existing certificates:

1. **Mount Certificates**: The containerized approach uses Docker volumes for certificate storage
2. **Run Setup**: Use the setup script and enable SSL when prompted
3. **Configure Domain**: Set your actual domain name

### For Local Development

For local development, you can:
- Use HTTP only (recommended for development)
- Generate self-signed certificates for testing HTTPS

## Architecture

The application uses a multi-container setup:

### Containers

1. **Frontend (nginx)**: Serves the React application and handles SSL termination
2. **Backend (Python/FastAPI)**: Provides the API endpoints
3. **Database (PostgreSQL)**: Stores application data
4. **Certbot (optional)**: Manages SSL certificates automatically

### SSL Certificate Management

The new containerized approach uses:
- **Shared volumes** for certificate storage between certbot and nginx
- **Webroot challenge** method (no container restarts needed)
- **Automatic renewal** weekly within the certbot container

```
┌─────────────────┐    ┌─────────────────┐
│     nginx       │    │     certbot     │
│   (frontend)    │◄──►│  (SSL certs)    │
└─────────────────┘    └─────────────────┘
         │                       │
         ▼                       ▼
┌─────────────────┐    ┌─────────────────┐
│   Docker Volume │    │   Docker Volume │
│  certbot_certs  │    │ certbot_webroot │
└─────────────────┘    └─────────────────┘
```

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
| `SSL_EMAIL`            | Email for Let's Encrypt            | -           |
| `SERVER_PORT`          | Backend server port                | `9500`      |
| `SERVER_HOST`          | Backend server host                | `0.0.0.0`   |
| `POSTGRES_PORT`        | PostgreSQL port                    | `6432`      |
| `POSTGRES_USER`        | PostgreSQL username                | `archeonotes` |
| `POSTGRES_PASSWORD`    | PostgreSQL password                | `secret`    |
| `POSTGRES_DB`          | PostgreSQL database name           | `archeonotes` |
| `DATABASE_NAME`        | Database file name                 | `archeonotes.db` |
| `VITE_API_BASE_URL`    | Frontend API endpoint URL          | Auto-configured |

## Frontend API Configuration

The frontend automatically configures the backend API URL based on your domain and port settings. However, you can manually override this configuration if needed.

### Automatic Configuration (Default)

The setup script automatically sets `VITE_API_BASE_URL` in your `.env` file:
- **Local development**: `http://localhost:9500`
- **Production domain**: `http://yourdomain.com:9500`

### Development .env File with Docker Override

If you have a `frontend/app/.env` file for local development:

```bash
# frontend/app/.env (for local development)
VITE_API_BASE_URL=https://external-dev-server:9500
VITE_ASR_WEBSOCKET_URL=wss://dev-asr-server/ws
VITE_ASR_TOKEN=dev-token-here
```

**Docker deployment will automatically override** `VITE_API_BASE_URL` while preserving other settings:
- ✅ **Local `npm run dev`**: Uses `frontend/app/.env` values
- ✅ **Docker build**: Overrides API URL, keeps other dev settings
- ✅ **Best of both worlds**: Development flexibility + automated deployment

### Manual Configuration

If you need to override the API URL manually:

#### Method 1: Environment File
```bash
# Add to your .env file
VITE_API_BASE_URL=http://yourdomain.com:9500

# Then rebuild frontend
docker compose down
docker compose build --no-cache frontend
docker compose up -d
```

#### Method 2: Docker Build Argument
```bash
# Pass as build argument
docker compose build --build-arg VITE_API_BASE_URL=http://yourdomain.com:9500 frontend

# Then start containers
docker compose up -d
```

#### Method 3: Docker Compose Override
Create a `docker-compose.override.yml` file:
```yaml
services:
  frontend:
    build:
      args:
        - VITE_API_BASE_URL=http://yourdomain.com:9500
```

### When Manual Configuration is Needed

You may need manual configuration for:
- **Reverse proxy setups**: `VITE_API_BASE_URL=https://yourdomain.com/api`
- **Different backend ports**: `VITE_API_BASE_URL=http://yourdomain.com:3000`
- **Load balancer scenarios**: `VITE_API_BASE_URL=https://api.yourdomain.com`
- **Development with external backend**: `VITE_API_BASE_URL=http://dev-server:9500`

**Important**: Remember to rebuild the frontend container after changing `VITE_API_BASE_URL` since it's compiled into the static assets during build time.

## Commands

### Setup Commands
```bash
# Interactive setup (recommended)
./setup.sh

# Containerized SSL setup (recommended)
./scripts/ssl-setup-containerized.sh -d yourdomain.com -e your@email.com

# Legacy SSL setup (not recommended)
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e your@email.com
```

### Application Management
```bash
# Start application
docker compose up --build -d

# Start with SSL profile (includes certbot for auto-renewal)
docker compose --profile ssl up --build -d

# View logs
docker compose logs -f

# Stop the application
docker compose down

# Restart with rebuild
docker compose up --build -d

# View specific service logs
docker compose logs -f frontend
docker compose logs -f backend
docker compose logs -f certbot
```

### SSL Certificate Management (Containerized)
```bash
# View renewal logs
docker compose logs certbot

# Restart auto-renewal service
docker compose restart certbot

# List certificates
docker compose run --rm certbot certificates

# Test renewal (dry run)
docker compose run --rm certbot renew --dry-run

# Force renewal
docker compose run --rm certbot renew --force-renewal

# Run certbot interactively
docker compose run --rm --entrypoint="" certbot sh
```

### Legacy SSL Commands
```bash
# Test legacy SSL renewal
sudo /usr/local/bin/renew-voice-app-ssl.sh

# Monitor legacy SSL renewal logs
tail -f /var/log/letsencrypt-renewal.log
```

### Backup Operations
```bash
# Create timestamped backup
./backup-restore.sh backup

# Create named backup
./backup-restore.sh backup before-upgrade

# List available backups
./backup-restore.sh list

# Restore from backup
./backup-restore.sh restore backup_name

# Clean up old backups
./backup-restore.sh cleanup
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