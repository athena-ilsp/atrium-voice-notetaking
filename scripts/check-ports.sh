#!/bin/bash

# Port Availability Checker for Voice Note Taking App
# Usage: ./check-ports.sh [port1] [port2] [port3...]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🔌 Port Availability Checker${NC}"
echo "============================"

# Function to check if a port is in use
check_port() {
    local port="$1"
    local method=""
    
    if command -v netstat &> /dev/null; then
        method="netstat"
        netstat -tuln 2>/dev/null | grep -q ":$port "
    elif command -v ss &> /dev/null; then
        method="ss"
        ss -tuln 2>/dev/null | grep -q ":$port "
    elif command -v lsof &> /dev/null; then
        method="lsof"
        lsof -i ":$port" &>/dev/null
    else
        # Fallback: try to connect to the port
        method="nc"
        if command -v nc &> /dev/null; then
            nc -z localhost "$port" 2>/dev/null
        else
            echo -e "${YELLOW}⚠️  No port checking utilities available (netstat, ss, lsof, nc)${NC}"
            return 1
        fi
    fi
}

# Function to find next available port
find_available_port() {
    local start_port="$1"
    local max_attempts="${2:-20}"
    local port="$start_port"
    
    while [ $port -le $((start_port + max_attempts)) ]; do
        if ! check_port "$port"; then
            echo "$port"
            return 0
        fi
        port=$((port + 1))
    done
    
    return 1
}

# Function to get process using a port
get_port_process() {
    local port="$1"
    
    if command -v lsof &> /dev/null; then
        lsof -i ":$port" 2>/dev/null | grep LISTEN | awk '{print $2, $1}' | head -1
    elif command -v netstat &> /dev/null; then
        netstat -tulpn 2>/dev/null | grep ":$port " | awk '{print $7}' | head -1
    elif command -v ss &> /dev/null; then
        ss -tulpn 2>/dev/null | grep ":$port " | awk '{print $6}' | head -1
    else
        echo "unknown"
    fi
}

# Default ports for the voice note taking app
DEFAULT_PORTS=(8080 8443 9500 6432)
DEFAULT_NAMES=("Frontend HTTP" "Frontend HTTPS" "Backend API" "PostgreSQL")

# Parse command line arguments or use defaults
if [ $# -eq 0 ]; then
    echo -e "${YELLOW}📋 Checking default application ports...${NC}"
    PORTS_TO_CHECK=("${DEFAULT_PORTS[@]}")
    PORT_NAMES=("${DEFAULT_NAMES[@]}")
else
    echo -e "${YELLOW}📋 Checking specified ports...${NC}"
    PORTS_TO_CHECK=("$@")
    PORT_NAMES=()
    for port in "${PORTS_TO_CHECK[@]}"; do
        PORT_NAMES+=("Port $port")
    done
fi

echo ""

# Check each port
CONFLICTS=()
SUGGESTIONS=()

for i in "${!PORTS_TO_CHECK[@]}"; do
    port="${PORTS_TO_CHECK[i]}"
    name="${PORT_NAMES[i]}"
    
    echo -e "${BLUE}🔍 Checking $name (port $port)...${NC}"
    
    if check_port "$port"; then
        echo -e "${RED}❌ Port $port is IN USE${NC}"
        
        # Try to identify what's using it
        process_info=$(get_port_process "$port")
        if [ "$process_info" != "unknown" ] && [ -n "$process_info" ]; then
            echo -e "${YELLOW}   Used by: $process_info${NC}"
        fi
        
        # Find alternative
        alternative=$(find_available_port "$port")
        if [ $? -eq 0 ]; then
            echo -e "${GREEN}💡 Suggested alternative: $alternative${NC}"
            SUGGESTIONS+=("$name: $port → $alternative")
        else
            echo -e "${RED}⚠️  No alternatives found in range $port-$((port + 20))${NC}"
            SUGGESTIONS+=("$name: $port → MANUAL_SELECTION_NEEDED")
        fi
        
        CONFLICTS+=("$port")
    else
        echo -e "${GREEN}✅ Port $port is AVAILABLE${NC}"
    fi
    echo ""
done

# Summary
echo -e "${BLUE}📊 Summary${NC}"
echo "=========="

if [ ${#CONFLICTS[@]} -eq 0 ]; then
    echo -e "${GREEN}🎉 All ports are available! No conflicts detected.${NC}"
else
    echo -e "${RED}⚠️  ${#CONFLICTS[@]} port conflict(s) detected:${NC}"
    for conflict in "${CONFLICTS[@]}"; do
        echo -e "   ${RED}• Port $conflict${NC}"
    done
    
    echo ""
    echo -e "${YELLOW}💡 Suggested changes:${NC}"
    for suggestion in "${SUGGESTIONS[@]}"; do
        echo -e "   ${YELLOW}• $suggestion${NC}"
    done
    
    echo ""
    echo -e "${BLUE}🔧 To fix conflicts:${NC}"
    echo "1. Update your .env file with suggested ports"
    echo "2. Or stop services using conflicting ports:"
    echo "   ${YELLOW}docker compose down${NC} (if you have other instances running)"
    echo "   ${YELLOW}sudo systemctl stop <service>${NC} (for system services)"
fi

echo ""
echo -e "${BLUE}🔧 Quick Commands:${NC}"
echo "• Check specific ports: $0 8080 9500 6432"
echo "• Show processes using ports: sudo netstat -tulpn | grep ':8080\\|:9500\\|:6432'"
echo "• Kill process on port: sudo kill \$(sudo lsof -t -i:8080)" 