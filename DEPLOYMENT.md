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

# Clean up old backups (older than 30 days)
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

### What Gets Backed Up

The script creates comprehensive backups including:

1. **Database**: Complete PostgreSQL database dump
2. **Uploads**: User-uploaded files from the backend
3. **Configuration**: Environment variables and settings
4. **SSL Certificates**: Both legacy (host-based) and containerized certificates
5. **Docker Volumes**: All persistent data volumes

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

#### Containerized SSL Issues

If you encounter issues with the containerized SSL setup:

1. **Check container logs**: `docker compose logs certbot`
2. **Verify domain accessibility**: Ensure your domain resolves to the server
3. **Check webroot**: `docker compose exec frontend ls -la /var/www/certbot`
4. **Test certificate request**: `docker compose run --rm certbot renew --dry-run`
5. **Manual certificate check**: `docker compose run --rm certbot certificates`

#### Legacy SSL Issues

For the legacy SSL setup:

1. **Check Certificate Files**: Ensure `fullchain.pem` and `privkey.pem` exist in the certificate directory
2. **Check Permissions**: Make sure the certificate files are readable
3. **Check Paths**: Verify the `SSL_CERT_PATH` points to the correct directory
4. **Check Renewal**: Verify auto-renewal with `sudo /usr/local/bin/renew-voice-app-ssl.sh`

### Let's Encrypt Issues

Common Let's Encrypt problems:

- **Domain not pointing to server**: Ensure DNS A record points to your server's IP
- **Port 80 blocked**: Let's Encrypt needs port 80 accessible during certificate issuance
- **Rate limits**: Let's Encrypt has rate limits (5 certificates per domain per week)
- **Email required**: Valid email address is required for Let's Encrypt registration
- **Webroot access**: Ensure nginx can serve files from `/var/www/certbot`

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
- **SSL/TLS**: Always use HTTPS in production (containerized Let's Encrypt recommended)
- **Environment Variables**: Use Docker secrets or external configuration for sensitive data
- **Database Security**: Change default PostgreSQL passwords
- **Firewall**: Configure firewall to only allow necessary ports
- **Container Security**: Keep base images updated

### Scaling & Performance
- **Reverse Proxy**: Consider using a reverse proxy (nginx, Traefik) for load balancing
- **SSL Termination**: SSL can be terminated at the reverse proxy level
- **CDN**: Use a CDN for static assets in production
- **Database**: Consider PostgreSQL connection pooling for high traffic
- **Container Orchestration**: Consider Kubernetes for large-scale deployments

### Monitoring & Maintenance
- **Monitoring**: Add monitoring and logging for production deployments
- **Backups**: Set up automated database backups (see Backup & Restore section)
- **SSL Monitoring**: Monitor SSL certificate expiration (auto-renewal should handle this)
- **Health Checks**: Use the `/health` endpoint for monitoring
- **Log Rotation**: Configure log rotation for Docker logs
- **Volume Management**: Monitor Docker volume usage

### Deployment Strategies
- **Domain Setup**: Ensure DNS A record points to your server before SSL setup
- **Staging Environment**: Test deployments in a staging environment first
- **Zero-Downtime**: Use `docker compose up -d` for zero-downtime deployments
- **Rollback**: Keep previous images for quick rollback if needed
- **CI/CD**: Consider setting up continuous integration and deployment

## Quick Reference

### Local Development
```bash
./setup.sh
# Choose localhost domain and HTTP only
```

### Production Deployment (Containerized SSL - Recommended)
```bash
# Step 1: Point your domain's DNS to the server
# Step 2: Run setup
./setup.sh
# Choose your domain and enable SSL with containerized Let's Encrypt automation

# Or manually:
./scripts/ssl-setup-containerized.sh -d yourdomain.com -e admin@yourdomain.com
```

### Production Deployment (Legacy SSL)
```bash
# Step 1: Point your domain's DNS to the server  
# Step 2: Run legacy setup
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e admin@yourdomain.com
```

### File Structure
```
voice-note-taking-app/
├── setup.sh                           # Interactive setup script
├── scripts/
│   ├── ssl-setup-containerized.sh     # Containerized SSL automation (recommended)
│   └── ssl-setup.sh                   # Legacy host-based SSL setup
├── docker-compose.yml                 # Docker services configuration
├── .env                               # Environment configuration
├── frontend/
│   ├── Dockerfile                     # Multi-stage build
│   ├── nginx.conf                     # HTTP configuration
│   ├── nginx-ssl.conf                 # HTTPS configuration
│   └── switch-config.sh               # Runtime config switcher
└── backend/
    └── Dockerfile                     # Backend container
```

### Docker Volumes (Containerized SSL)
```
certbot_certs    # SSL certificates storage
certbot_webroot  # ACME challenge files
postgres_data    # Database storage
```

### Default URLs
- **Local HTTP**: http://localhost:8080
- **Production HTTP**: http://yourdomain.com:8080 (redirects to HTTPS)
- **Production HTTPS**: https://yourdomain.com:8443
- **Backend API**: http://localhost:9500
- **Health Check**: http://localhost:8080/health

### SSL Setup Comparison

| Feature | Containerized (Recommended) | Legacy |
|---------|----------------------------|--------|
| Host dependencies | ✅ None | ❌ Requires certbot installation |
| Root access | ✅ Not required | ❌ Requires sudo |
| Container isolation | ✅ Fully containerized | ❌ Mixed host/container |
| Auto-renewal | ✅ Built-in container | ❌ Host-level cron |
| Cloud deployment | ✅ Perfect fit | ❌ Complex |
| Security | ✅ Better isolation | ❌ Host-level access |
| Maintenance | ✅ Simple | ❌ More complex |