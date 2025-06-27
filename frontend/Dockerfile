# Build stage
FROM node:22 AS build

WORKDIR /app

# Build argument for API base URL
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Copy package files
COPY app/package.json ./
COPY app/package-lock.json* ./

# Install dependencies
RUN npm install

# Copy source code
COPY app/ ./

# Build the application
RUN npm run build

# Production stage
FROM nginx:alpine

# Copy built assets from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Create directory for nginx configurations
RUN mkdir -p /etc/nginx/conf.d

# Copy nginx configuration files
COPY nginx.conf /etc/nginx/nginx.conf
COPY nginx-ssl.conf /etc/nginx/nginx-ssl.conf

# Create a backup of the HTTP config
RUN cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak

# Create ssl directory for certificates
RUN mkdir -p /etc/nginx/ssl

# Create a script to switch between HTTP and HTTPS configs
COPY switch-config.sh /usr/local/bin/switch-config.sh
RUN chmod +x /usr/local/bin/switch-config.sh

# Expose ports
EXPOSE 80 443

# Default to HTTP configuration
CMD ["/usr/local/bin/switch-config.sh"]
