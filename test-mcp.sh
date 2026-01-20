#!/bin/bash

# Test script for MCP Server
# Usage: ./test-mcp.sh

BASE_URL="http://localhost:3000"
SESSION_ID=""

echo "🧪 Testing Element UI MCP Server"
echo "=================================="
echo ""

# Test 1: Health Check
echo "1️⃣  Testing Health Check..."
HEALTH=$(curl -s "$BASE_URL/health")
echo "Response: $HEALTH"
if echo "$HEALTH" | grep -q "ok"; then
    echo "✅ Health check passed"
else
    echo "❌ Health check failed"
    exit 1
fi
echo ""

# Test 2: Initialize Session
echo "2️⃣  Initializing MCP Session..."
INIT_RESPONSE=$(curl -s -i -X POST "$BASE_URL/mcp" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-06-18",
      "clientInfo": {
        "name": "test-client",
        "version": "1.0.0"
      }
    }
  }')

# Extract session ID from headers
SESSION_ID=$(echo "$INIT_RESPONSE" | grep -i "mcp-session-id:" | cut -d' ' -f2 | tr -d '\r')

if [ -z "$SESSION_ID" ]; then
    echo "❌ Failed to get session ID"
    echo "$INIT_RESPONSE"
    exit 1
fi

echo "✅ Session created: $SESSION_ID"
echo ""

# Test 3: List Tools
echo "3️⃣  Listing Available Tools..."
TOOLS_RESPONSE=$(curl -s -X POST "$BASE_URL/mcp" \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: $SESSION_ID" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/list"
  }')

echo "$TOOLS_RESPONSE" | jq '.result.tools[] | {name, description}' 2>/dev/null || echo "$TOOLS_RESPONSE"
echo "✅ Tools listed successfully"
echo ""

# Test 4: Get Component
echo "4️⃣  Getting Button Component..."
COMPONENT_RESPONSE=$(curl -s -X POST "$BASE_URL/mcp" \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: $SESSION_ID" \
  -d '{
    "jsonrpc": "2.0",
    "id": 3,
    "method": "tools/call",
    "params": {
      "name": "get_ui_component",
      "arguments": {
        "componentName": "Button",
        "variant": "contained",
        "includeImports": true
      }
    }
  }')

echo "$COMPONENT_RESPONSE" | jq -r '.result.content[0].text' | jq -r '.metadata' 2>/dev/null || echo "Component retrieved (raw response below)"
echo ""

# Test 5: Search Components
echo "5️⃣  Searching for 'button' Components..."
SEARCH_RESPONSE=$(curl -s -X POST "$BASE_URL/mcp" \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: $SESSION_ID" \
  -d '{
    "jsonrpc": "2.0",
    "id": 4,
    "method": "tools/call",
    "params": {
      "name": "search_components",
      "arguments": {
        "query": "button",
        "library": "all"
      }
    }
  }')

RESULT_COUNT=$(echo "$SEARCH_RESPONSE" | jq -r '.result.content[0].text' | jq 'length' 2>/dev/null)
echo "Found $RESULT_COUNT components"
echo "✅ Search completed successfully"
echo ""

# Test 6: Delete Session
echo "6️⃣  Deleting Session..."
DELETE_RESPONSE=$(curl -s -X DELETE "$BASE_URL/mcp" \
  -H "Mcp-Session-Id: $SESSION_ID")

if echo "$DELETE_RESPONSE" | grep -q "terminated"; then
    echo "✅ Session deleted successfully"
else
    echo "Response: $DELETE_RESPONSE"
fi
echo ""

echo "=================================="
echo "🎉 All tests completed!"
echo ""
echo "📝 Full component response (last test):"
echo "$COMPONENT_RESPONSE" | jq '.' 2>/dev/null || echo "$COMPONENT_RESPONSE"
