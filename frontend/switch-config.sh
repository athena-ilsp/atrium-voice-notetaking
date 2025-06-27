#!/bin/sh

# Switch nginx configuration based on SSL_ENABLED environment variable
# Also updates server_name based on DOMAIN_NAME environment variable

set -e

# Default values
SSL_ENABLED=${SSL_ENABLED:-false}
DOMAIN_NAME=${DOMAIN_NAME:-localhost}

echo "🔧 Configuring nginx..."
echo "SSL_ENABLED: $SSL_ENABLED"
echo "DOMAIN_NAME: $DOMAIN_NAME"

if [ "$SSL_ENABLED" = "true" ]; then
    echo "🔒 Using HTTPS configuration"
    
    # Check if SSL certificates exist (try both locations)
    if [ -f "/etc/nginx/ssl/live/$DOMAIN_NAME/fullchain.pem" ] && [ -f "/etc/nginx/ssl/live/$DOMAIN_NAME/privkey.pem" ]; then
        echo "✅ Found Let's Encrypt certificates for $DOMAIN_NAME"
        # Create symlinks for nginx to find certificates
        ln -sf "/etc/nginx/ssl/live/$DOMAIN_NAME/fullchain.pem" /etc/nginx/ssl/fullchain.pem
        ln -sf "/etc/nginx/ssl/live/$DOMAIN_NAME/privkey.pem" /etc/nginx/ssl/privkey.pem
    elif [ -f "/etc/nginx/ssl/fullchain.pem" ] && [ -f "/etc/nginx/ssl/privkey.pem" ]; then
        echo "✅ Found existing SSL certificates"
    else
        echo "❌ SSL certificates not found! Please ensure certificates are available"
        echo "Expected locations:"
        echo "  - /etc/nginx/ssl/live/$DOMAIN_NAME/fullchain.pem"
        echo "  - /etc/nginx/ssl/live/$DOMAIN_NAME/privkey.pem"
        echo "  OR"
        echo "  - /etc/nginx/ssl/fullchain.pem"
        echo "  - /etc/nginx/ssl/privkey.pem"
        exit 1
    fi
    
    # Use SSL configuration
    cp /etc/nginx/nginx-ssl.conf /etc/nginx/nginx.conf
else
    echo "🌐 Using HTTP configuration"
    # Use HTTP configuration (restore from backup)
    if [ -f "/etc/nginx/nginx.conf.bak" ]; then
        cp /etc/nginx/nginx.conf.bak /etc/nginx/nginx.conf
    fi
fi

# Update server_name in the configuration
if [ "$DOMAIN_NAME" != "localhost" ]; then
    echo "🌍 Setting domain name to: $DOMAIN_NAME"
    sed -i "s/server_name _;/server_name $DOMAIN_NAME;/g" /etc/nginx/nginx.conf
    sed -i "s/server_name localhost;/server_name $DOMAIN_NAME;/g" /etc/nginx/nginx.conf
fi

echo "✅ Nginx configuration complete"

# Test nginx configuration
nginx -t

# Start nginx
echo "🚀 Starting nginx..."
exec nginx -g "daemon off;" 