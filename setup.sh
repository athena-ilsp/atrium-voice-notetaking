#!/bin/bash

# Voice Note Taking App Setup Script
# This script prompts for configuration options and starts the application

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🎤 Voice Note Taking App Setup${NC}"
echo "=============================================="
echo ""

# Function to prompt for yes/no input
prompt_yes_no() {
    local prompt="$1"
    local default="$2"
    local response
    
    while true; do
        if [ "$default" = "y" ]; then
            echo -ne "${YELLOW}$prompt [Y/n]: ${NC}"
        else
            echo -ne "${YELLOW}$prompt [y/N]: ${NC}"
        fi
        
        read -r response
        
        # Use default if empty response
        if [ -z "$response" ]; then
            response="$default"
        fi
        
        case "$response" in
            [Yy]|[Yy][Ee][Ss])
                return 0
                ;;
            [Nn]|[Nn][Oo])
                return 1
                ;;
            *)
                echo -e "${RED}Please answer yes (y) or no (n).${NC}"
                ;;
        esac
    done
}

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

# Check if .env file exists and offer to load it
if [ -f ".env" ]; then
    if prompt_yes_no "Found existing .env file. Load previous configuration?" "y"; then
        source .env
        echo -e "${GREEN}✅ Loaded configuration from .env${NC}"
    fi
fi

echo ""
echo -e "${BLUE}📋 Configuration Setup${NC}"
echo "----------------------"

# Ask for domain name
DOMAIN_NAME=$(prompt_input "Enter domain name (use 'localhost' for local development)" "${DOMAIN_NAME:-localhost}")

# Ask if SSL should be enabled
if prompt_yes_no "Enable SSL/TLS (HTTPS)?" "${SSL_ENABLED:-n}"; then
    SSL_ENABLED="true"
    
    echo ""
    echo -e "${YELLOW}🔒 SSL Configuration${NC}"
    echo "-------------------"
    
    # Check if certificates directory exists
    SSL_CERT_PATH=$(prompt_input "SSL certificates directory path" "${SSL_CERT_PATH:-./certs}")
    
    if [ ! -d "$SSL_CERT_PATH" ]; then
        echo -e "${YELLOW}⚠️  SSL certificate directory does not exist: $SSL_CERT_PATH${NC}"
        if prompt_yes_no "Create directory?" "y"; then
            mkdir -p "$SSL_CERT_PATH"
            echo -e "${GREEN}✅ Created directory: $SSL_CERT_PATH${NC}"
        fi
    fi
    
    # Check for certificate files
    if [ ! -f "$SSL_CERT_PATH/fullchain.pem" ] || [ ! -f "$SSL_CERT_PATH/privkey.pem" ]; then
        echo -e "${RED}❌ SSL certificate files not found in $SSL_CERT_PATH${NC}"
        echo "Required files:"
        echo "  - fullchain.pem (or certificate.pem)"
        echo "  - privkey.pem (or private.key)"
        echo ""
        echo -e "${YELLOW}💡 Options to obtain SSL certificates:${NC}"
        echo "   1. Use our containerized Let's Encrypt automation: ./scripts/ssl-setup-containerized.sh"
        echo "   2. Use manual certificate management: sudo ./scripts/ssl-setup.sh"
        echo "   3. Manually place certificates in the certbot_certs Docker volume"
        echo ""
        
        if prompt_yes_no "Would you like to run the containerized Let's Encrypt automation now?" "y"; then
            if [ "$DOMAIN_NAME" = "localhost" ]; then
                echo -e "${RED}❌ Cannot use Let's Encrypt with localhost${NC}"
                echo "Please use a real domain name or provide existing certificates"
                if prompt_yes_no "Continue without SSL?" "n"; then
                    SSL_ENABLED="false"
                else
                    echo -e "${RED}Setup cancelled.${NC}"
                    exit 1
                fi
            else
                SSL_EMAIL=$(prompt_input "Email address for Let's Encrypt" "${SSL_EMAIL:-}")
                if [ -z "$SSL_EMAIL" ]; then
                    echo -e "${RED}Email is required for Let's Encrypt${NC}"
                    exit 1
                fi
                
                echo -e "${YELLOW}🔄 Running containerized Let's Encrypt setup...${NC}"
                echo "This will run: ./scripts/ssl-setup-containerized.sh -d $DOMAIN_NAME -e $SSL_EMAIL"
                
                if [ -f "./scripts/ssl-setup-containerized.sh" ]; then
                    bash ./scripts/ssl-setup-containerized.sh -d "$DOMAIN_NAME" -e "$SSL_EMAIL"
                    if [ $? -eq 0 ]; then
                        echo -e "${GREEN}✅ SSL certificates obtained successfully!${NC}"
                        # Exit here since the SSL script already started the application
                        echo -e "${GREEN}✨ Setup complete! Your application is running with SSL.${NC}"
                        exit 0
                    else
                        echo -e "${RED}❌ SSL setup failed${NC}"
                        if prompt_yes_no "Continue without SSL?" "n"; then
                            SSL_ENABLED="false"
                        else
                            exit 1
                        fi
                    fi
                else
                    echo -e "${RED}❌ SSL setup script not found at ./scripts/ssl-setup-containerized.sh${NC}"
                    if prompt_yes_no "Continue anyway? (SSL will fail to start)" "n"; then
                        echo -e "${YELLOW}⚠️  Continuing with missing certificates...${NC}"
                    else
                        echo -e "${RED}Setup cancelled. Please add SSL certificates and try again.${NC}"
                        exit 1
                    fi
                fi
            fi
        else
            if prompt_yes_no "Continue anyway? (SSL will fail to start)" "n"; then
                echo -e "${YELLOW}⚠️  Continuing with missing certificates...${NC}"
            else
                echo -e "${RED}Setup cancelled. Please add SSL certificates and try again.${NC}"
                exit 1
            fi
        fi
    else
        echo -e "${GREEN}✅ SSL certificates found${NC}"
    fi
    
    if [ "$SSL_ENABLED" = "true" ]; then
        FRONTEND_HTTPS_PORT=$(prompt_input "HTTPS port for frontend" "${FRONTEND_HTTPS_PORT:-8443}")
    fi
else
    SSL_ENABLED="false"
fi

# Function to check if a port is in use
check_port() {
    local port="$1"
    if command -v netstat &> /dev/null; then
        netstat -tuln 2>/dev/null | grep -q ":$port "
    elif command -v ss &> /dev/null; then
        ss -tuln 2>/dev/null | grep -q ":$port "
    else
        # Fallback: try to bind to the port
        if command -v nc &> /dev/null; then
            ! nc -z localhost "$port" 2>/dev/null
        else
            return 1  # Can't check, assume available
        fi
    fi
}

# Function to find next available port
find_available_port() {
    local start_port="$1"
    local port="$start_port"
    
    while [ $port -le $((start_port + 20)) ]; do
        if ! check_port "$port"; then
            echo "$port"
            return 0
        fi
        port=$((port + 1))
    done
    
    echo "$start_port"  # Fallback to original
    return 1
}

# Function to suggest port with availability check
suggest_port() {
    local service_name="$1"
    local default_port="$2"
    local current_value="$3"
    
    echo -e "${YELLOW}🔍 Checking port availability for $service_name...${NC}"
    
    if check_port "$current_value"; then
        echo -e "${RED}⚠️  Port $current_value is already in use!${NC}"
        local suggested_port=$(find_available_port "$current_value")
        if [ "$suggested_port" != "$current_value" ]; then
            echo -e "${GREEN}💡 Suggested available port: $suggested_port${NC}"
            prompt_input "Port for $service_name (suggested: $suggested_port)" "$suggested_port"
        else
            echo -e "${YELLOW}⚠️  Could not find alternative port automatically${NC}"
            prompt_input "Port for $service_name (WARNING: $current_value may be in use)" "$current_value"
        fi
    else
        echo -e "${GREEN}✅ Port $current_value is available${NC}"
        prompt_input "Port for $service_name" "$current_value"
    fi
}

# Port configuration with availability checking
echo ""
echo -e "${BLUE}🌐 Port Configuration${NC}"
echo "--------------------"

# Ask for HTTP port
FRONTEND_HTTP_PORT=$(suggest_port "Frontend HTTP" "8080" "${FRONTEND_HTTP_PORT:-8080}")

# Ask for backend port  
SERVER_PORT=$(suggest_port "Backend API" "9500" "${SERVER_PORT:-9500}")

# Ask for database configuration
echo ""
echo -e "${BLUE}🗄️  Database Configuration${NC}"
echo "-------------------------"
POSTGRES_PORT=$(suggest_port "PostgreSQL" "6432" "${POSTGRES_PORT:-6432}")

# Save configuration to .env file
echo ""
echo -e "${BLUE}💾 Saving Configuration${NC}"
echo "----------------------"

cat > .env << EOF
# Frontend Configuration
SSL_ENABLED=$SSL_ENABLED
DOMAIN_NAME=$DOMAIN_NAME
FRONTEND_HTTP_PORT=$FRONTEND_HTTP_PORT
EOF

if [ "$SSL_ENABLED" = "true" ]; then
    cat >> .env << EOF
FRONTEND_HTTPS_PORT=$FRONTEND_HTTPS_PORT
SSL_CERT_PATH=$SSL_CERT_PATH
EOF
fi

cat >> .env << EOF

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

echo -e "${GREEN}✅ Configuration saved to .env${NC}"

# Display configuration summary
echo ""
echo -e "${BLUE}📋 Configuration Summary${NC}"
echo "========================"
echo -e "Domain: ${GREEN}$DOMAIN_NAME${NC}"
echo -e "SSL/TLS: ${GREEN}$SSL_ENABLED${NC}"
echo -e "Frontend HTTP port: ${GREEN}$FRONTEND_HTTP_PORT${NC}"
if [ "$SSL_ENABLED" = "true" ]; then
    echo -e "Frontend HTTPS port: ${GREEN}$FRONTEND_HTTPS_PORT${NC}"
    echo -e "SSL certificates path: ${GREEN}$SSL_CERT_PATH${NC}"
fi
echo -e "Backend port: ${GREEN}$SERVER_PORT${NC}"
echo -e "PostgreSQL port: ${GREEN}$POSTGRES_PORT${NC}"
echo ""

# Ask if user wants to start the application
if prompt_yes_no "Start the application now?" "y"; then
    echo ""
    echo -e "${BLUE}🚀 Starting Application${NC}"
    echo "======================"
    
    echo -e "${YELLOW}Running: docker compose up --build -d${NC}"
    
    # Export environment variables and start docker compose
    export SSL_ENABLED DOMAIN_NAME FRONTEND_HTTP_PORT SERVER_PORT POSTGRES_PORT
    export POSTGRES_USER=archeonotes POSTGRES_PASSWORD=secret POSTGRES_DB=archeonotes DATABASE_NAME=archeonotes.db SERVER_HOST=0.0.0.0
    
    if [ "$SSL_ENABLED" = "true" ]; then
        export FRONTEND_HTTPS_PORT SSL_CERT_PATH
    fi
    
    docker compose up --build -d
    
    echo ""
    echo -e "${GREEN}🎉 Application started successfully!${NC}"
    echo "=================================="
    echo ""
    echo -e "${BLUE}📡 Service Access Points:${NC}"
    echo "-------------------------"
    
    if [ "$SSL_ENABLED" = "true" ]; then
        if [ "$DOMAIN_NAME" = "localhost" ]; then
            echo -e "${GREEN}🌐 Frontend (HTTPS): https://localhost:$FRONTEND_HTTPS_PORT${NC}"
            echo -e "${GREEN}🌐 Frontend (HTTP):  http://localhost:$FRONTEND_HTTP_PORT${NC} ${YELLOW}(redirects to HTTPS)${NC}"
        else
            echo -e "${GREEN}🌐 Frontend (HTTPS): https://$DOMAIN_NAME:$FRONTEND_HTTPS_PORT${NC}"
            echo -e "${GREEN}🌐 Frontend (HTTP):  http://$DOMAIN_NAME:$FRONTEND_HTTP_PORT${NC} ${YELLOW}(redirects to HTTPS)${NC}"
        fi
    else
        if [ "$DOMAIN_NAME" = "localhost" ]; then
            echo -e "${GREEN}🌐 Frontend:         http://localhost:$FRONTEND_HTTP_PORT${NC}"
        else
            echo -e "${GREEN}🌐 Frontend:         http://$DOMAIN_NAME:$FRONTEND_HTTP_PORT${NC}"
        fi
    fi
    
    echo -e "${GREEN}🔧 Backend API:      http://localhost:$SERVER_PORT${NC}"
    echo -e "${GREEN}🗄️  PostgreSQL:      localhost:$POSTGRES_PORT${NC}"
    echo ""
    echo -e "${BLUE}🔌 Port Summary:${NC}"
    echo "----------------"
    echo -e "Frontend HTTP:  ${GREEN}$FRONTEND_HTTP_PORT${NC}"
    if [ "$SSL_ENABLED" = "true" ]; then
        echo -e "Frontend HTTPS: ${GREEN}$FRONTEND_HTTPS_PORT${NC}"
    fi
    echo -e "Backend API:    ${GREEN}$SERVER_PORT${NC}"
    echo -e "PostgreSQL:     ${GREEN}$POSTGRES_PORT${NC}"
    echo ""
    echo -e "${YELLOW}📋 Useful commands:${NC}"
    echo "  docker compose logs -f          # View logs"
    echo "  docker compose down             # Stop application"
    echo "  docker compose up --build -d    # Restart with rebuild"
    
else
    echo ""
    echo -e "${YELLOW}⏸️  Setup complete. To start the application later, run:${NC}"
    echo "   source .env && docker compose up --build -d"
fi

echo ""
echo -e "${GREEN}✨ Setup complete!${NC}" 