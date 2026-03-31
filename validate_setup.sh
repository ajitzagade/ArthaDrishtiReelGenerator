#!/usr/bin/env bash

# Colors for terminal output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "🔍 Validating ArthaDrishti Reel Studio infrastructure setup..."
echo "------------------------------------------------------------"

FAILED_CHECKS=0

function check_status() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓ $2${NC}"
    else
        echo -e "${RED}✗ $3${NC}"
        FAILED_CHECKS=$((FAILED_CHECKS + 1))
    fi
}

function warn_status() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓ $2${NC}"
    else
        echo -e "${YELLOW}! $3 (Warning)${NC}"
    fi
}

# 1. ── Check Docker ──
command -v docker >/dev/null 2>&1
check_status $? "Docker CLI is installed" "Docker CLI is not installed. Please install OrbStack or Docker Desktop."

if command -v docker >/dev/null 2>&1; then
    docker info >/dev/null 2>&1
    check_status $? "Docker daemon is running" "Docker daemon is not running. Please start your Docker engine."
fi

# 2. ── Check Ports ──
function check_port() {
    nc -z localhost $1 >/dev/null 2>&1
    if [ $? -eq 0 ]; then
        echo -e "${RED}✗ Port $1 is already in use by another application. Please free it up.${NC}"
        FAILED_CHECKS=$((FAILED_CHECKS + 1))
    else
        echo -e "${GREEN}✓ Port $1 is free${NC}"
    fi
}
check_port 3000  # Next.js
check_port 8000  # FastAPI
check_port 6379  # Redis

# 3. ── Check Credentials & Files ──
if [ -f ".env" ]; then
    echo -e "${GREEN}✓ .env file exists${NC}"
    
    # Check if critical API keys are set (not empty and not 'your-key-here')
    for KEY in GOOGLE_API_KEY ELEVENLABS_API_KEY RUNWAY_API_KEY SYNCLABS_API_KEY; do
        VALUE=$(grep "^$KEY=" .env | cut -d '=' -f2 | tr -d '"' | tr -d "'" | tr -d ' ')
        if [ -z "$VALUE" ] || [[ "$VALUE" == *"your"* ]]; then
            echo -e "${RED}✗ $KEY is missing or invalid in .env${NC}"
            FAILED_CHECKS=$((FAILED_CHECKS + 1))
        else
            echo -e "${GREEN}✓ $KEY is configured${NC}"
        fi
    done
else
    echo -e "${RED}✗ .env file is missing. Please copy .env.example to .env and fill it.${NC}"
    FAILED_CHECKS=$((FAILED_CHECKS + 1))
fi

if [ -f "credentials/gcp-key.json" ]; then
    check_status 0 "GCP Service Account JSON exists" ""
else
    check_status 1 "" "Missing credentials/gcp-key.json. Please download it from Google Cloud Console."
fi

# 4. ── Check Assets ──
if [ -f "backend/assets/fonts/Mukta-Regular.ttf" ]; then
    warn_status 0 "Mukta font exists for Devanagari subtitles" ""
else
    warn_status 1 "" "Mukta font missing (backend/assets/fonts/Mukta-Regular.ttf). Devanagari text may render as boxes."
fi

if [ -f "backend/assets/disclaimer.png" ]; then
    warn_status 0 "Custom disclaimer graphic exists" ""
else
    warn_status 1 "" "No custom disclaimer.png found. Falling back to programmatic text disclaimer."
fi

echo "------------------------------------------------------------"
if [ $FAILED_CHECKS -eq 0 ]; then
    echo -e "${GREEN}🎉 All checks passed! Your infrastructure is ready to scale.${NC}"
    echo -e "You can start the studio securely by running: ${YELLOW}docker compose up --build${NC}"
else
    echo -e "${RED}⚠️  Found $FAILED_CHECKS blocking issue(s). Please fix them before running docker compose.${NC}"
    exit 1
fi
