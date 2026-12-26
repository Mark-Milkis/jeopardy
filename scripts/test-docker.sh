#!/bin/bash
# Docker Build Test Script
# Tests the Docker build and verifies the image

set -e

echo "🐳 Testing Docker Build for Jeopardy Pro"
echo "========================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Helper function
test_step() {
    local description=$1
    echo -n "$description... "
}

pass() {
    echo -e "${GREEN}✓ PASS${NC}"
    ((++TESTS_PASSED))
}

fail() {
    local msg=${1:-""}
    echo -e "${RED}✗ FAIL${NC} $msg"
    ((++TESTS_FAILED))
}

info() {
    echo -e "${YELLOW}ℹ${NC} $1"
}

# Test 1: Build the image
BUILD_ENV=$(node server/version.js --env)
BUILD_ARGS=()
while IFS= read -r field; do
    BUILD_ARGS+=(--build-arg "$field")
done <<< "$BUILD_ENV"
EXPECTED_VERSION=$(printf '%s\n' "$BUILD_ENV" | sed -n 's/^VERSION=//p')
test_step "Building Docker image"
if docker build "${BUILD_ARGS[@]}" -t jeopardy:test . > /tmp/docker-build.log 2>&1; then
    pass
else
    fail "(see /tmp/docker-build.log)"
    echo "Build failed. Last 20 lines:"
    tail -20 /tmp/docker-build.log
    exit 1
fi

# Test 2: Check image size
test_step "Checking image size"
SIZE=$(docker images jeopardy:test --format "{{.Size}}")
echo -e "${GREEN}✓${NC} Size: $SIZE"
((++TESTS_PASSED))

# Test 3: Confirm the client bundle and server use the Git-derived version
test_step "Checking client and server versions"
if docker run --rm jeopardy:test node -e '
    const fs = require("node:fs");
    const expected = process.argv[1];
    const files = fs.readdirSync("public/assets").filter(name => name.endsWith(".js"));
    if (require("./server/version").getVersion().fullVersion !== expected ||
        !files.some(name => fs.readFileSync("public/assets/" + name, "utf8").includes(expected))) process.exit(1);
' "$EXPECTED_VERSION"; then
    pass
else
    fail
fi

# Test 4: Check frontend was built
test_step "Checking frontend build output"
if docker run --rm jeopardy:test test -f public/index.html; then
    pass
else
    fail
fi

# Test 5: Check assets directory
test_step "Checking frontend assets"
if docker run --rm jeopardy:test test -d public/assets; then
    pass
else
    fail
fi

# Test 6: Check server files
test_step "Checking server files"
if docker run --rm jeopardy:test test -f server/index.js; then
    pass
else
    fail
fi

# Test 7: Check non-root user
test_step "Checking container runs as non-root"
USER=$(docker run --rm jeopardy:test whoami)
if [ "$USER" = "nodejs" ]; then
    pass
else
    fail "(running as $USER)"
fi

# Test 8: Start container and check health
test_step "Starting container"
CONTAINER_ID=$(docker run -d -p 3001:3000 jeopardy:test)
if [ -n "$CONTAINER_ID" ]; then
    pass
    info "Container ID: ${CONTAINER_ID:0:12}"
else
    fail
fi

# Wait for startup
sleep 3

# Test 9: Check if server is responding
test_step "Checking server health endpoint"
if curl -sf http://localhost:3001/health > /dev/null 2>&1; then
    pass
else
    fail
fi

# Test 10: Check version endpoint
test_step "Checking version API endpoint"
if VERSION_RESPONSE=$(curl -sf http://localhost:3001/api/version) &&
   node -e 'process.exit(JSON.parse(process.argv[1]).fullVersion === process.argv[2] ? 0 : 1)' "$VERSION_RESPONSE" "$EXPECTED_VERSION"; then
    pass
    info "Version: $EXPECTED_VERSION"
else
    fail
fi

# Test 11: Check frontend is served
test_step "Checking frontend is served"
if curl -sf http://localhost:3001/ | grep -q "<!DOCTYPE html>"; then
    pass
else
    fail
fi

# Cleanup
echo ""
echo "Cleaning up..."
docker stop $CONTAINER_ID > /dev/null 2>&1
docker rm $CONTAINER_ID > /dev/null 2>&1
echo "Container removed"

# Summary
echo ""
echo "=========================================="
echo "Test Results:"
echo "  Passed: ${GREEN}$TESTS_PASSED${NC}"
echo "  Failed: ${RED}$TESTS_FAILED${NC}"
echo "=========================================="
echo ""

# Display version info
echo "Version Information:"
echo "-------------------"
printf '%s\n' "$VERSION_RESPONSE"

echo ""

# Display image details
echo "Image Details:"
echo "-------------"
docker images jeopardy:test --format "Size: {{.Size}}\nCreated: {{.CreatedSince}}"

echo ""

# Exit with appropriate code
if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All tests passed!${NC}"
    echo ""
    echo "To run the container:"
    echo "  docker run -p 3000:3000 jeopardy:test"
    echo ""
    echo "Or use docker-compose:"
    echo "  docker compose up -d"
    exit 0
else
    echo -e "${RED}❌ Some tests failed!${NC}"
    exit 1
fi
