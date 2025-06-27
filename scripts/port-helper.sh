#!/bin/bash

# Port Helper Functions for Voice Note Taking App
# Source this file to use these helper functions in other scripts

# Function to get suggested port for a specific port
get_suggested_port() {
    local port="$1"
    local script_dir="$(dirname "${BASH_SOURCE[0]}")"
    
    # Run check-ports in quiet mode and capture both output and exit code
    local result
    result=$("$script_dir/check-ports.sh" --quiet "$port" 2>/dev/null)
    local exit_code=$?
    
    if [ $exit_code -eq 0 ]; then
        # Port is available, return the same port
        echo "$port"
    else
        # Port is in use, extract suggested port (format: PORT:AVAILABLE:SUGGESTED)
        echo "$result" | cut -d':' -f3
    fi
}

# Function to check if a port is available
is_port_available() {
    local port="$1"
    local script_dir="$(dirname "${BASH_SOURCE[0]}")"
    
    "$script_dir/check-ports.sh" --quiet "$port" >/dev/null 2>&1
    return $?
}

# Function to get all app port suggestions
get_app_port_suggestions() {
    local script_dir="$(dirname "${BASH_SOURCE[0]}")"
    
    # Check all default app ports and return suggestions
    local output=$("$script_dir/check-ports.sh" --quiet 2>/dev/null)
    
    # Parse the output and create associative array-like output
    echo "$output" | while IFS=':' read -r port available suggested; do
        case "$port" in
            8080) echo "FRONTEND_HTTP_PORT=$suggested" ;;
            8443) echo "FRONTEND_HTTPS_PORT=$suggested" ;;
            9500) echo "SERVER_PORT=$suggested" ;;
            6432) echo "POSTGRES_PORT=$suggested" ;;
        esac
    done
}

# Function to display port check results with colors (for use in other scripts)
display_port_check() {
    local port="$1"
    local name="$2"
    local script_dir="$(dirname "${BASH_SOURCE[0]}")"
    
    # Colors
    local RED='\033[0;31m'
    local GREEN='\033[0;32m'
    local YELLOW='\033[1;33m'
    local NC='\033[0m'
    
    echo -e "${YELLOW}🔍 Checking $name (port $port)...${NC}"
    
    if is_port_available "$port"; then
        echo -e "${GREEN}✅ Port $port is available${NC}"
        echo "$port"
    else
        echo -e "${RED}⚠️  Port $port is already in use!${NC}"
        local suggested=$(get_suggested_port "$port")
        if [ "$suggested" != "$port" ]; then
            echo -e "${GREEN}💡 Suggested available port: $suggested${NC}"
            echo "$suggested"
        else
            echo -e "${YELLOW}⚠️  Could not find alternative port automatically${NC}"
            echo "$port"
        fi
    fi
} 