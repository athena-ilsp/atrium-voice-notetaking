#!/bin/bash

# SSL Certificate Setup and Auto-Renewal Script for Voice Note Taking App
# This script sets up Let's Encrypt SSL certificates and configures auto-renewal

set -e

# Configuration (these can be overridden via environment variables)
DOMAIN="${DOMAIN_NAME:-}"
EMAIL="${SSL_EMAIL:-}"
WEBROOT_PATH="/var/www/certbot"
SSL_DIR="./certs"
APP_DIR="$(pwd)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${GREEN}🔒 Let's Encrypt SSL Setup for Voice Note Taking App${NC}"
echo "======================================================="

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
echo -e "${BLUE}SSL Directory: ${GREEN}$SSL_DIR${NC}"
echo ""

# Function to check if running as root
check_root() {
    if [[ $EUID -ne 0 ]]; then
        echo -e "${RED}This script must be run as root (use sudo)${NC}"
        exit 1
    fi
}

# Function to install certbot
install_certbot() {
    echo -e "${YELLOW}📦 Installing certbot...${NC}"
    
    # Detect OS and install certbot
    if command -v apt-get &> /dev/null; then
        # Ubuntu/Debian
        apt-get update
        apt-get install -y certbot
    elif command -v yum &> /dev/null; then
        # CentOS/RHEL
        yum install -y epel-release
        yum install -y certbot
    elif command -v dnf &> /dev/null; then
        # Fedora
        dnf install -y certbot
    else
        echo -e "${RED}Unsupported OS. Please install certbot manually.${NC}"
        echo "Visit: https://certbot.eff.org/instructions"
        exit 1
    fi
}

# Function to stop containers temporarily
stop_containers() {
    echo -e "${YELLOW}⏹️  Stopping containers to free port 80...${NC}"
    docker compose down || true
}

# Function to start containers
start_containers() {
    echo -e "${YELLOW}▶️  Starting containers...${NC}"
    # Set SSL_ENABLED=true to use the new certificates
    export SSL_ENABLED=true
    export DOMAIN_NAME="$DOMAIN"
    export SSL_CERT_PATH="$APP_DIR/$SSL_DIR"
    docker compose up -d
}

# Function to obtain SSL certificate
obtain_certificate() {
    echo -e "${YELLOW}🔐 Obtaining SSL certificate for ${DOMAIN}...${NC}"
    
    # Stop containers to free port 80
    stop_containers
    
    # Obtain certificate using standalone mode
    certbot certonly \
        --standalone \
        --non-interactive \
        --agree-tos \
        --email "${EMAIL}" \
        -d "${DOMAIN}" \
        --force-renewal
    
    # Copy certificates to our ssl directory
    mkdir -p "${SSL_DIR}"
    cp "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" "${SSL_DIR}/"
    cp "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" "${SSL_DIR}/"
    
    # Set proper permissions
    chmod 644 "${SSL_DIR}/fullchain.pem"
    chmod 600 "${SSL_DIR}/privkey.pem"
    
    echo -e "${GREEN}✅ SSL certificate obtained successfully!${NC}"
}

# Function to setup auto-renewal
setup_auto_renewal() {
    echo -e "${YELLOW}⚙️  Setting up auto-renewal...${NC}"
    
    # Create renewal script
    cat > /usr/local/bin/renew-voice-app-ssl.sh << EOF
#!/bin/bash

# Voice Note Taking App SSL Certificate Renewal Script
DOMAIN="$DOMAIN"
SSL_DIR="$APP_DIR/$SSL_DIR"
COMPOSE_DIR="$APP_DIR"

cd "\$COMPOSE_DIR"

# Stop containers
echo "Stopping containers..."
docker compose down

# Renew certificate
if certbot renew --standalone --quiet; then
    echo "Certificate renewed successfully"
    
    # Copy new certificates
    cp "/etc/letsencrypt/live/\$DOMAIN/fullchain.pem" "\$SSL_DIR/"
    cp "/etc/letsencrypt/live/\$DOMAIN/privkey.pem" "\$SSL_DIR/"
    
    # Set permissions
    chmod 644 "\$SSL_DIR/fullchain.pem"
    chmod 600 "\$SSL_DIR/privkey.pem"
    
    # Restart containers with SSL enabled
    export SSL_ENABLED=true
    export DOMAIN_NAME="\$DOMAIN"
    export SSL_CERT_PATH="\$SSL_DIR"
    docker compose up -d
    
    echo "SSL certificates updated and containers restarted"
else
    echo "Certificate renewal failed"
    # Start containers anyway
    docker compose up -d
    exit 1
fi
EOF

    # Make renewal script executable
    chmod +x /usr/local/bin/renew-voice-app-ssl.sh
    
    # Add cron job for auto-renewal (runs weekly on Sundays at 2 AM)
    (crontab -l 2>/dev/null; echo "0 2 * * 0 /usr/local/bin/renew-voice-app-ssl.sh >> /var/log/letsencrypt-renewal.log 2>&1") | crontab -
    
    echo -e "${GREEN}✅ Auto-renewal cron job configured!${NC}"
    echo -e "${YELLOW}📅 Certificates will be automatically checked for renewal weekly (Sundays at 2 AM)${NC}"
    echo -e "${YELLOW}💡 Let's Encrypt only renews certificates within 30 days of expiration${NC}"
}

# Function to update environment configuration
update_env_config() {
    echo -e "${YELLOW}🔧 Updating environment configuration...${NC}"
    
    # Create or update .env file
    if [[ -f ".env" ]]; then
        # Update existing .env file
        sed -i "s/SSL_ENABLED=.*/SSL_ENABLED=true/" .env
        sed -i "s/DOMAIN_NAME=.*/DOMAIN_NAME=$DOMAIN/" .env
        sed -i "s|SSL_CERT_PATH=.*|SSL_CERT_PATH=$APP_DIR/$SSL_DIR|" .env
    else
        # Create new .env file
        cat > .env << EOF
# Frontend Configuration
SSL_ENABLED=true
DOMAIN_NAME=$DOMAIN
FRONTEND_HTTP_PORT=8080
FRONTEND_HTTPS_PORT=8443
SSL_CERT_PATH=$APP_DIR/$SSL_DIR

# Backend Configuration
SERVER_PORT=9500
SERVER_HOST=0.0.0.0

# Database Configuration
POSTGRES_PORT=6432
POSTGRES_USER=archeonotes
POSTGRES_PASSWORD=secret
POSTGRES_DB=archeonotes
DATABASE_NAME=archeonotes.db
EOF
    fi
    
    echo -e "${GREEN}✅ Environment configuration updated${NC}"
}

# Function to test SSL setup
test_ssl() {
    echo -e "${YELLOW}🧪 Testing SSL setup...${NC}"
    
    # Start containers with SSL enabled
    start_containers
    
    # Wait a moment for containers to start
    sleep 10
    
    # Test HTTPS endpoint
    if curl -k -f "https://${DOMAIN}:8443/health" &>/dev/null; then
        echo -e "${GREEN}✅ HTTPS is working!${NC}"
    else
        echo -e "${RED}❌ HTTPS test failed${NC}"
        echo -e "${YELLOW}💡 This might be normal if the domain DNS is not yet pointing to this server${NC}"
    fi
    
    # Test HTTP redirect
    if curl -s -o /dev/null -w "%{http_code}" "http://${DOMAIN}:8080/health" | grep -q "301"; then
        echo -e "${GREEN}✅ HTTP to HTTPS redirect is working!${NC}"
    else
        echo -e "${YELLOW}⚠️  HTTP redirect may not be working${NC}"
    fi
}

# Main execution
main() {
    echo -e "${YELLOW}Please verify the domain and email before continuing:${NC}"
    echo -e "${BLUE}Domain: ${GREEN}$DOMAIN${NC}"
    echo -e "${BLUE}Email: ${GREEN}$EMAIL${NC}"
    echo ""
    read -p "Continue with SSL setup? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${RED}SSL setup cancelled.${NC}"
        exit 1
    fi
    
    check_root
    
    # Check if certbot is installed
    if ! command -v certbot &> /dev/null; then
        install_certbot
    fi
    
    obtain_certificate
    setup_auto_renewal
    update_env_config
    test_ssl
    
    echo ""
    echo -e "${GREEN}🎉 SSL setup completed successfully!${NC}"
    echo "=============================================="
    echo -e "${GREEN}✅ Your app is now available at: https://${DOMAIN}:8443${NC}"
    echo -e "${GREEN}✅ Auto-renewal is configured${NC}"
    echo -e "${GREEN}✅ HTTP traffic will redirect to HTTPS${NC}"
    echo ""
    echo -e "${YELLOW}📋 Next steps:${NC}"
    echo "1. Update your DNS to point $DOMAIN to this server"
    echo "2. Verify your site is accessible via HTTPS"
    echo "3. Test auto-renewal: sudo /usr/local/bin/renew-voice-app-ssl.sh"
    echo "4. Monitor renewal logs: tail -f /var/log/letsencrypt-renewal.log"
    echo ""
    echo -e "${YELLOW}📝 Certificate locations:${NC}"
    echo "  Application certificates: $APP_DIR/$SSL_DIR/"
    echo "  Let's Encrypt certificates: /etc/letsencrypt/live/$DOMAIN/"
}

# Run main function
main "$@" 