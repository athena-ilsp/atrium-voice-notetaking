#!/bin/bash

# Port Availability Checker for Voice Note Taking App
# Usage: ./check-ports.sh [--quiet|--json] [port1] [port2] [port3...]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Parse flags
QUIET_MODE=false
JSON_MODE=false

while [[ $1 == --* ]]; do
    case $1 in
        --quiet)
            QUIET_MODE=true
            shift
            ;;
        --json)
            JSON_MODE=true
            QUIET_MODE=true  # JSON implies quiet
            shift
            ;;
        *)
            echo "Unknown flag: $1" >&2
            exit 1
            ;;
    esac
done

if [ "$QUIET_MODE" = false ]; then
    echo -e "${BLUE}🔌 Port Availability Checker${NC}"
    echo "============================"
fi

# Function to check if a port is in use
check_port() {
    local port="$1"
    
    # Method 1: Check Docker containers first (common cause of "invisible" conflicts)
    if command -v docker &> /dev/null; then
        if docker ps --format "table {{.Ports}}" 2>/dev/null | grep -q "0.0.0.0:$port->"; then
            return 0  # Port is in use by Docker
        fi
    fi
    
    # Method 2: netstat (most reliable for host processes)
    if command -v netstat &> /dev/null; then
        if netstat -tuln 2>/dev/null | grep -q ":$port "; then
            return 0  # Port is in use
        fi
    fi
    
    # Method 3: ss (modern alternative to netstat)
    if command -v ss &> /dev/null; then
        if ss -tuln 2>/dev/null | grep -q ":$port "; then
            return 0  # Port is in use
        fi
    fi
    
    # Method 4: lsof (if available)
    if command -v lsof &> /dev/null; then
        if lsof -i ":$port" &>/dev/null; then
            return 0  # Port is in use
        fi
    fi
    
    # Method 5: nc (netcat) - try to connect
    if command -v nc &> /dev/null; then
        if nc -z localhost "$port" 2>/dev/null; then
            return 0  # Port is in use
        fi
    fi
    
    # If no utilities available, assume port is free
    return 1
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
    
    # Check Docker containers first
    if command -v docker &> /dev/null; then
        local docker_container=$(docker ps --format "table {{.Names}}\t{{.Ports}}" 2>/dev/null | grep "0.0.0.0:$port->" | awk '{print $1}' | head -1)
        if [ -n "$docker_container" ]; then
            echo "Docker container: $docker_container"
            return 0
        fi
    fi
    
    # Check host processes
    if command -v lsof &> /dev/null; then
        local result=$(lsof -i ":$port" 2>/dev/null | grep LISTEN | awk '{print $2, $1}' | head -1)
        if [ -n "$result" ]; then
            echo "$result"
            return 0
        fi
    fi
    
    if command -v netstat &> /dev/null; then
        local result=$(netstat -tulpn 2>/dev/null | grep ":$port " | awk '{print $7}' | head -1)
        if [ -n "$result" ]; then
            echo "$result"
            return 0
        fi
    fi
    
    if command -v ss &> /dev/null; then
        local result=$(ss -tulpn 2>/dev/null | grep ":$port " | awk '{print $6}' | head -1)
        if [ -n "$result" ]; then
            echo "$result"
            return 0
        fi
    fi
    
    echo "unknown"
}

# Default ports for the voice note taking app
DEFAULT_PORTS=(8080 8443 9500 6432)
DEFAULT_NAMES=("Frontend HTTP" "Frontend HTTPS" "Backend API" "PostgreSQL")

# Function for machine-readable output
output_machine_readable() {
    local port="$1"
    local name="$2"
    local available="$3"
    local suggested="$4"
    local process_info="$5"
    
    if [ "$JSON_MODE" = true ]; then
        echo "{\"port\":$port,\"name\":\"$name\",\"available\":$available,\"suggested\":$suggested,\"process\":\"$process_info\"}"
    else
        # Simple format: PORT:AVAILABLE:SUGGESTED
        echo "$port:$available:$suggested"
    fi
}

# Parse command line arguments or use defaults
if [ $# -eq 0 ]; then
    [ "$QUIET_MODE" = false ] && echo -e "${YELLOW}📋 Checking default application ports...${NC}"
    PORTS_TO_CHECK=("${DEFAULT_PORTS[@]}")
    PORT_NAMES=("${DEFAULT_NAMES[@]}")
else
    [ "$QUIET_MODE" = false ] && echo -e "${YELLOW}📋 Checking specified ports...${NC}"
    PORTS_TO_CHECK=("$@")
    PORT_NAMES=()
    for port in "${PORTS_TO_CHECK[@]}"; do
        PORT_NAMES+=("Port $port")
    done
fi

[ "$QUIET_MODE" = false ] && echo ""

# Check each port
CONFLICTS=()
SUGGESTIONS=()

for i in "${!PORTS_TO_CHECK[@]}"; do
    port="${PORTS_TO_CHECK[i]}"
    name="${PORT_NAMES[i]}"
    
    [ "$QUIET_MODE" = false ] && echo -e "${BLUE}🔍 Checking $name (port $port)...${NC}"
    
    if check_port "$port"; then
        # Port is in use
        process_info=$(get_port_process "$port")
        alternative=$(find_available_port "$port")
        
        if [ "$QUIET_MODE" = true ]; then
            # Machine-readable output
            if [ $? -eq 0 ]; then
                output_machine_readable "$port" "$name" "false" "$alternative" "$process_info"
            else
                output_machine_readable "$port" "$name" "false" "$port" "$process_info"
            fi
        else
            # Pretty output
            echo -e "${RED}❌ Port $port is IN USE${NC}"
            if [ "$process_info" != "unknown" ] && [ -n "$process_info" ]; then
                echo -e "${YELLOW}   Used by: $process_info${NC}"
            fi
            if [ $? -eq 0 ]; then
                echo -e "${GREEN}💡 Suggested alternative: $alternative${NC}"
                SUGGESTIONS+=("$name: $port → $alternative")
            else
                echo -e "${RED}⚠️  No alternatives found in range $port-$((port + 20))${NC}"
                SUGGESTIONS+=("$name: $port → MANUAL_SELECTION_NEEDED")
            fi
        fi
        
        CONFLICTS+=("$port")
    else
        # Port is available
        if [ "$QUIET_MODE" = true ]; then
            output_machine_readable "$port" "$name" "true" "$port" ""
        else
            echo -e "${GREEN}✅ Port $port is AVAILABLE${NC}"
        fi
    fi
    [ "$QUIET_MODE" = false ] && echo ""
done

# Summary (only in pretty mode)
if [ "$QUIET_MODE" = false ]; then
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
    echo "• Machine-readable output: $0 --quiet 8080 9500 6432"
    echo "• JSON output: $0 --json 8080 9500 6432"
    echo "• Show processes using ports: sudo netstat -tulpn | grep ':8080\\|:9500\\|:6432'"
    echo "• Kill process on port: sudo kill \$(sudo lsof -t -i:8080)"
fi

# Exit with error code if conflicts found (useful for scripts)
[ ${#CONFLICTS[@]} -gt 0 ] && exit 1 || exit 0 