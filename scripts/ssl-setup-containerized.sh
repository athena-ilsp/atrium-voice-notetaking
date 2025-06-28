#!/bin/bash

# Containerized SSL Certificate Setup Script for Voice Note Taking App
# This script uses Docker containers for SSL certificate management

set -e

# Configuration (these can be overridden via environment variables)
DOMAIN="${DOMAIN_NAME:-}"
EMAIL="${SSL_EMAIL:-}"
APP_DIR="$(pwd)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to prompt for input with default
prompt_input() {
    local prompt="$1"
    local default="$2"
    local response

    echo -ne "${YELLOW}$prompt [$default]: ${NC}" >&2
    read -r response

    if [ -z "$response" ]; then
        echo "$default"
    else
        echo "$response"
    fi
}

echo -e "${GREEN}🔒 Containerized Let's Encrypt SSL Setup for Voice Note Taking App${NC}"
echo "=================================================================="

# Function to show usage
show_usage() {
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  -d, --domain DOMAIN    Domain name for SSL certificate"
    echo "  -e, --email EMAIL      Email address for Let's Encrypt"
    echo "  -h, --help            Show this help message"
    echo ""
    echo "Environment Variables:"
    echo "  DOMAIN_NAME           Domain name for SSL certificate"
    echo "  SSL_EMAIL             Email address for Let's Encrypt"
    echo ""
    echo "Example:"
    echo "  $0 -d mydomain.com -e admin@mydomain.com"
    echo "  DOMAIN_NAME=mydomain.com SSL_EMAIL=admin@mydomain.com $0"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -d|--domain)
            DOMAIN="$2"
            shift 2
            ;;
        -e|--email)
            EMAIL="$2"
            shift 2
            ;;
        -h|--help)
            show_usage
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            show_usage
            exit 1
            ;;
    esac
done

# Validate required parameters
if [[ -z "$DOMAIN" ]]; then
    echo -e "${RED}❌ Domain name is required${NC}"
    echo "Set DOMAIN_NAME environment variable or use -d option"
    show_usage
    exit 1
fi

if [[ -z "$EMAIL" ]]; then
    echo -e "${RED}❌ Email address is required${NC}"
    echo "Set SSL_EMAIL environment variable or use -e option"
    show_usage
    exit 1
fi

echo -e "${BLUE}Domain: ${GREEN}$DOMAIN${NC}"
echo -e "${BLUE}Email: ${GREEN}$EMAIL${NC}"
echo ""

# Function to check if Docker is available
check_docker() {
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}❌ Docker is not installed or not in PATH${NC}"
        exit 1
    fi

    if ! docker compose version &> /dev/null; then
        echo -e "${RED}❌ Docker Compose is not available${NC}"
        exit 1
    fi
}

# Source port helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/port-helper.sh"

# Function to read existing .env file values
read_current_env() {
    # Set defaults
    local default_postgres=6432
    local default_frontend=8080
    local default_backend=9500
    
    # Read from .env file if it exists
    if [[ -f ".env" ]]; then
        echo -e "${YELLOW}📖 Reading current configuration from .env...${NC}"
        
        # Read current values from .env, use defaults if not found
        POSTGRES_PORT=$(grep "^POSTGRES_PORT=" .env 2>/dev/null | cut -d'=' -f2 | tr -d '"' | tr -d ' ' || echo "$default_postgres")
        FRONTEND_HTTP_PORT=$(grep "^FRONTEND_HTTP_PORT=" .env 2>/dev/null | cut -d'=' -f2 | tr -d '"' | tr -d ' ')
        SERVER_PORT=$(grep "^SERVER_PORT=" .env 2>/dev/null | cut -d'=' -f2 | tr -d '"' | tr -d ' ' || echo "$default_backend")
        
        # Use defaults if values are empty
        [[ -z "$FRONTEND_HTTP_PORT" ]] && FRONTEND_HTTP_PORT="$default_frontend"
        [[ -z "$POSTGRES_PORT" ]] && POSTGRES_PORT="$default_postgres" 
        [[ -z "$SERVER_PORT" ]] && SERVER_PORT="$default_backend"
        
        # Debug output
        echo -e "${BLUE}   PostgreSQL port: ${POSTGRES_PORT}${NC}"
        echo -e "${BLUE}   Frontend port: ${FRONTEND_HTTP_PORT}${NC}"
        echo -e "${BLUE}   Backend port: ${SERVER_PORT}${NC}"
    else
        echo -e "${YELLOW}📝 No .env file found, using defaults${NC}"
        # Use defaults if no .env file
        POSTGRES_PORT="$default_postgres"
        FRONTEND_HTTP_PORT="$default_frontend"
        SERVER_PORT="$default_backend"
    fi
}

# Function to check and suggest ports
check_and_suggest_ports() {
    echo -e "${YELLOW}🔍 Checking port availability...${NC}"
    
    # Read current configuration first
    read_current_env
    
    # Check the actual configured ports (not hardcoded defaults)
    local suggested_postgres=$(get_suggested_port "$POSTGRES_PORT")
    local suggested_frontend=$(get_suggested_port "$FRONTEND_HTTP_PORT")
    local suggested_backend=$(get_suggested_port "$SERVER_PORT")
    
    # Display results and update variables if suggestions differ
    if [ "$suggested_postgres" != "$POSTGRES_PORT" ]; then
        echo -e "${RED}⚠️  Port $POSTGRES_PORT (PostgreSQL) is already in use!${NC}"
        echo -e "${GREEN}💡 Using available port: $suggested_postgres${NC}"
        POSTGRES_PORT="$suggested_postgres"
    else
        echo -e "${GREEN}✅ Port $POSTGRES_PORT (PostgreSQL) is available${NC}"
    fi
    
    if [ "$suggested_frontend" != "$FRONTEND_HTTP_PORT" ]; then
        echo -e "${RED}⚠️  Port $FRONTEND_HTTP_PORT (Frontend HTTP) is already in use!${NC}"
        echo -e "${GREEN}💡 Using available port: $suggested_frontend${NC}"
        FRONTEND_HTTP_PORT="$suggested_frontend"
    else
        echo -e "${GREEN}✅ Port $FRONTEND_HTTP_PORT (Frontend HTTP) is available${NC}"
    fi
    
    if [ "$suggested_backend" != "$SERVER_PORT" ]; then
        echo -e "${RED}⚠️  Port $SERVER_PORT (Backend API) is already in use!${NC}"
        echo -e "${GREEN}💡 Using available port: $suggested_backend${NC}"
        SERVER_PORT="$suggested_backend"
    else
        echo -e "${GREEN}✅ Port $SERVER_PORT (Backend API) is available${NC}"
    fi
}

# Function to update environment configuration
update_env_config() {
    echo -e "${YELLOW}🔧 Updating environment configuration...${NC}"
    
    # Create or update .env file
    if [[ -f ".env" ]]; then
        # Update existing .env file
        sed -i "s/SSL_ENABLED=.*/SSL_ENABLED=true/" .env
        sed -i "s/DOMAIN_NAME=.*/DOMAIN_NAME=$DOMAIN/" .env
        
        # Add SSL_EMAIL if not present
        if ! grep -q "SSL_EMAIL=" .env; then
            echo "SSL_EMAIL=$EMAIL" >> .env
        else
            sed -i "s/SSL_EMAIL=.*/SSL_EMAIL=$EMAIL/" .env
        fi
    else
        # Create new .env file
        cat > .env << EOF
# Frontend Configuration
SSL_ENABLED=true
DOMAIN_NAME=$DOMAIN
FRONTEND_HTTP_PORT=$FRONTEND_HTTP_PORT
FRONTEND_HTTPS_PORT=8443
SSL_EMAIL=$EMAIL

# Backend Configuration
SERVER_PORT=$SERVER_PORT
SERVER_HOST=0.0.0.0

# Database Configuration
POSTGRES_PORT=$POSTGRES_PORT
POSTGRES_USER=archeonotes
POSTGRES_PASSWORD=secret
POSTGRES_DB=archeonotes
DATABASE_NAME=archeonotes.db
EOF
    fi
    
    echo -e "${GREEN}✅ Environment configuration updated${NC}"
}

# Function to clean up any existing containers
cleanup_docker_state() {
    echo -e "${YELLOW}🧹 Cleaning up any existing Docker state...${NC}"
    
    # Stop and remove containers from this project
    docker compose down --remove-orphans 2>/dev/null || true
    
    # Remove any containers that might be stuck
    docker rm -f archeonotes_backend archeonotes_frontend voice-note-taking-app-db-1 2>/dev/null || true
    
    # Only remove networks from this project (more targeted)
    docker network rm voice-note-taking-app_default 2>/dev/null || true
    
    echo -e "${GREEN}✅ Docker state cleaned up${NC}"
}

# Function to start application without SSL first
start_http_app() {
    echo -e "${YELLOW}🌐 Starting application in HTTP mode for certificate challenge...${NC}"
    
    # Clean up first to avoid port conflicts
    cleanup_docker_state
    
    # Temporarily disable SSL
    export SSL_ENABLED=false
    export DOMAIN_NAME="$DOMAIN"
    export FRONTEND_HTTP_PORT="$FRONTEND_HTTP_PORT"
    export SERVER_PORT="$SERVER_PORT"
    export POSTGRES_PORT="$POSTGRES_PORT"
    export POSTGRES_USER=archeonotes
    export POSTGRES_PASSWORD=secret
    export POSTGRES_DB=archeonotes
    export DATABASE_NAME=archeonotes.db
    export SERVER_HOST=0.0.0.0
    
    echo -e "${BLUE}🔧 Using ports: PostgreSQL=${POSTGRES_PORT}, Frontend=${FRONTEND_HTTP_PORT}, Backend=${SERVER_PORT}${NC}"
    
    docker compose up -d frontend backend db
    
    # Wait for services to be ready
    echo -e "${YELLOW}⏳ Waiting for services to start...${NC}"
    sleep 10
    
    # Test if the application is accessible
    if curl -s "http://${DOMAIN}:$FRONTEND_HTTP_PORT/health" > /dev/null; then
        echo -e "${GREEN}✅ Application is accessible via HTTP${NC}"
    else
        echo -e "${YELLOW}⚠️ Application health check failed, but continuing with certificate request${NC}"
    fi
}

# Function to obtain SSL certificate using containerized certbot
obtain_certificate() {
    echo -e "${YELLOW}🔐 Obtaining SSL certificate for ${DOMAIN} using containerized certbot...${NC}"
    
    # Export environment variables for certbot
    export DOMAIN_NAME="$DOMAIN"
    export SSL_EMAIL="$EMAIL"
    
    # Run certbot to obtain certificate
    echo -e "${YELLOW}📋 Running: docker compose run --rm certbot certonly --webroot...${NC}"
    
    docker compose run --rm certbot \
        certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "$EMAIL" \
        --agree-tos \
        --no-eff-email \
        --force-renewal \
        -d "$DOMAIN"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ SSL certificate obtained successfully!${NC}"
        
        # Copy certificates to the expected location for nginx
        echo -e "${YELLOW}📁 Copying certificates to nginx location...${NC}"
        docker compose run --rm --entrypoint="" certbot \
            sh -c "cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem /etc/letsencrypt/fullchain.pem && cp /etc/letsencrypt/live/$DOMAIN/privkey.pem /etc/letsencrypt/privkey.pem"
    else
        echo -e "${RED}❌ Failed to obtain SSL certificate${NC}"
        return 1
    fi
}

# Function to start application with SSL enabled
start_ssl_app() {
    echo -e "${YELLOW}🔒 Restarting application with SSL enabled...${NC}"
    
    # Stop current containers
    docker compose down
    
    # Start with SSL enabled
    export SSL_ENABLED=true
    export DOMAIN_NAME="$DOMAIN"
    export FRONTEND_HTTP_PORT="$FRONTEND_HTTP_PORT"
    export FRONTEND_HTTPS_PORT=8443
    export SSL_EMAIL="$EMAIL"
    export SERVER_PORT="$SERVER_PORT"
    export POSTGRES_PORT="$POSTGRES_PORT"
    export POSTGRES_USER=archeonotes
    export POSTGRES_PASSWORD=secret
    export POSTGRES_DB=archeonotes
    export DATABASE_NAME=archeonotes.db
    export SERVER_HOST=0.0.0.0
    
    docker compose up -d
    
    # Also start the certbot service for auto-renewal
    docker compose --profile ssl up -d certbot
}

# Function to test SSL setup
test_ssl() {
    echo -e "${YELLOW}🧪 Testing SSL setup...${NC}"
    
    # Wait a moment for containers to start
    sleep 15
    
    # Test HTTPS endpoint
    if curl -k -f "https://${DOMAIN}:8443/health" &>/dev/null; then
        echo -e "${GREEN}✅ HTTPS is working!${NC}"
    else
        echo -e "${RED}❌ HTTPS test failed${NC}"
        echo -e "${YELLOW}💡 This might be normal if the domain DNS is not yet pointing to this server${NC}"
    fi
    
    # Test HTTP redirect
    if curl -s -o /dev/null -w "%{http_code}" "http://${DOMAIN}:$FRONTEND_HTTP_PORT/health" | grep -q "301"; then
        echo -e "${GREEN}✅ HTTP to HTTPS redirect is working!${NC}"
    else
        echo -e "${YELLOW}⚠️ HTTP redirect may not be working${NC}"
    fi
}

# Function to setup auto-renewal info
setup_auto_renewal_info() {
    echo -e "${YELLOW}⚙️ Auto-renewal configuration...${NC}"
    
    echo -e "${GREEN}✅ Auto-renewal is configured within the certbot container!${NC}"
    echo -e "${YELLOW}📅 The certbot container will automatically check for renewal weekly${NC}"
    echo -e "${YELLOW}💡 Let's Encrypt only renews certificates within 30 days of expiration${NC}"
    echo ""
    echo -e "${YELLOW}📋 Certificate management commands:${NC}"
    echo "  docker compose logs certbot                    # View renewal logs"
    echo "  docker compose restart certbot                # Restart auto-renewal service"
    echo "  docker compose run --rm certbot certificates  # List certificates"
    echo "  docker compose run --rm certbot renew --dry-run  # Test renewal"
    echo ""
    echo -e "${BLUE}🔌 Final Port Configuration:${NC}"
    echo "Frontend HTTP:  $FRONTEND_HTTP_PORT"
    echo "Frontend HTTPS: 8443"
    echo "Backend API:    $SERVER_PORT"
    echo "PostgreSQL:     $POSTGRES_PORT"
}

# Main execution
main() {
    echo -e "${YELLOW}Please verify the domain and email before continuing:${NC}"
    echo -e "${BLUE}Domain: ${GREEN}$DOMAIN${NC}"
    echo -e "${BLUE}Email: ${GREEN}$EMAIL${NC}"
    echo ""
    echo -e "${YELLOW}⚠️ Important: Ensure your domain's DNS A record points to this server before continuing!${NC}"
    echo ""
    read -p "Continue with SSL setup? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${RED}SSL setup cancelled.${NC}"
        exit 1
    fi
    
    check_docker
    check_and_suggest_ports
    update_env_config
    start_http_app
    
    # Check if frontend is using non-standard ports
    if [[ "$FRONTEND_HTTP_PORT" != "80" && "$FRONTEND_HTTPS_PORT" != "443" ]]; then
        echo -e "${YELLOW}⚙️  Frontend is using non-standard ports: HTTP $FRONTEND_HTTP_PORT, HTTPS $FRONTEND_HTTPS_PORT${NC}"
        echo -e "${YELLOW}🔑 Setting up SSL certificates using DNS-01 challenge...${NC}"

        # Prompt for DNS provider
        echo -e "${YELLOW}Select DNS provider for DNS-01 challenge:${NC}"
        echo "1. GoDaddy"
        echo "2. Cloudflare"
        echo "3. Manual DNS setup"
        read -p "Enter the number of your choice: " dns_choice

        case $dns_choice in
            1)
                # GoDaddy
                GODADDY_INI="./godaddy.ini"
                if [ -f "$GODADDY_INI" ]; then
                    echo -e "${GREEN}Using existing GoDaddy credentials file: $GODADDY_INI${NC}"
                else
                    echo -e "${YELLOW}GoDaddy credentials file not found. Please enter your API key and secret.${NC}"
                    GODADDY_API_KEY=$(prompt_input "Enter GoDaddy API Key" "${GODADDY_API_KEY:-}")
                    GODADDY_API_SECRET=$(prompt_input "Enter GoDaddy API Secret" "${GODADDY_API_SECRET:-}")
                    echo "dns_godaddy_api_key = $GODADDY_API_KEY" > "$GODADDY_INI"
                    echo "dns_godaddy_api_secret = $GODADDY_API_SECRET" >> "$GODADDY_INI"
                    chmod 600 "$GODADDY_INI"
                    echo -e "${GREEN}GoDaddy credentials file created: $GODADDY_INI${NC}"
                fi
                certbot certonly \
                    --dns-godaddy \
                    --dns-godaddy-credentials "$GODADDY_INI" \
                    -d "$DOMAIN" \
                    --email "$EMAIL" \
                    --agree-tos \
                    --non-interactive
                ;;
            2)
                # Cloudflare
                CLOUDFLARE_INI="./cloudflare.ini"
                if [ -f "$CLOUDFLARE_INI" ]; then
                    echo -e "${GREEN}Using existing Cloudflare credentials file: $CLOUDFLARE_INI${NC}"
                else
                    echo -e "${YELLOW}Cloudflare credentials file not found. Please enter your API token.${NC}"
                    CLOUDFLARE_API_TOKEN=$(prompt_input "Enter Cloudflare API Token" "${CLOUDFLARE_API_TOKEN:-}")
                    echo "dns_cloudflare_api_token = $CLOUDFLARE_API_TOKEN" > "$CLOUDFLARE_INI"
                    chmod 600 "$CLOUDFLARE_INI"
                    echo -e "${GREEN}Cloudflare credentials file created: $CLOUDFLARE_INI${NC}"
                fi
                certbot certonly \
                    --dns-cloudflare \
                    --dns-cloudflare-credentials "$CLOUDFLARE_INI" \
                    -d "$DOMAIN" \
                    --email "$EMAIL" \
                    --agree-tos \
                    --non-interactive
                ;;
            3)
                # Manual DNS setup
                echo -e "${YELLOW}You will be prompted to create a DNS TXT record for domain validation.${NC}"
                certbot -d "$DOMAIN" --manual --preferred-challenges dns certonly
                ;;
            *)
                echo -e "${RED}Invalid choice. Please run the script again and select a valid option.${NC}"
                exit 1
                ;;
        esac
    else
        echo -e "${GREEN}✅ Frontend is using standard ports. No DNS-01 challenge needed.${NC}"
    fi

    if obtain_certificate; then
        start_ssl_app
        setup_auto_renewal_info
        test_ssl
        
        echo ""
        echo -e "${GREEN}🎉 Containerized SSL setup completed successfully!${NC}"
        echo "========================================================="
        echo -e "${GREEN}✅ Your app is now available at: https://${DOMAIN}:8443${NC}"
        echo -e "${GREEN}✅ Auto-renewal is configured in the certbot container${NC}"
        echo -e "${GREEN}✅ HTTP traffic will redirect to HTTPS${NC}"
        echo ""
        echo -e "${YELLOW}📋 Next steps:${NC}"
        echo "1. Verify your site is accessible via HTTPS"
        echo "2. Monitor the certbot container: docker compose logs -f certbot"
        echo "3. Test renewal: docker compose run --rm certbot renew --dry-run"
        echo ""
        echo -e "${YELLOW}📝 Certificate information:${NC}"
        echo "  Certificates are managed in Docker volumes (certbot_certs)"
        echo "  Auto-renewal runs weekly within the certbot container"
        echo "  No host-level configuration required!"
    else
        echo -e "${RED}❌ SSL setup failed${NC}"
        echo -e "${YELLOW}💡 You can still run the application in HTTP mode${NC}"
        exit 1
    fi
}

# Run main function
main "$@" 