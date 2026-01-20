# Getting Started with Element UI MCP Server

This guide will help you set up and run the Element UI MCP Server locally.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js 20+**: [Download](https://nodejs.org/)
- **Redis 7+**: [Download](https://redis.io/download)
- **Git**: [Download](https://git-scm.com/)

You will also need:

- **GitHub Personal Access Token**: [Create one here](https://github.com/settings/tokens)
  - Required scopes: `repo` (for private repos) or `public_repo` (for public repos)
- **Artifactory NPM Token**: Contact your Artifactory administrator

## Quick Start (5 minutes)

### 1. Clone and Install

```bash
# Clone the repository
git clone <repository-url>
cd elements-mcp-server

# Install dependencies
npm install
```

### 2. Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your credentials
nano .env  # or use your preferred editor
```

**Minimum required configuration**:

```env
# GitHub Token (required for Element library)
GITHUB_TOKEN=ghp_your_token_here

# Redis (local default)
REDIS_URL=redis://localhost:6379

# Server
PORT=3000
NODE_ENV=development
```

### 3. Start Redis

**macOS (with Homebrew)**:
```bash
brew install redis
brew services start redis
```

**Linux (Ubuntu/Debian)**:
```bash
sudo apt-get install redis-server
sudo systemctl start redis
```

**Windows**:
Download and run Redis from [GitHub](https://github.com/microsoftarchive/redis/releases)

**Or use Docker**:
```bash
docker run -d -p 6379:6379 redis:7-alpine
```

### 4. Start the Server

```bash
# Development mode with hot reload
npm run dev
```

You should see:

```
[2026-01-20T10:30:00.000Z] [INFO] Starting Element UI MCP Server...
[2026-01-20T10:30:00.100Z] [INFO] Redis connected
[2026-01-20T10:30:00.200Z] [INFO] MCP Server started {"port":3000,"host":"0.0.0.0","nodeEnv":"development"}
```

### 5. Test the Server

**Check health**:
```bash
curl http://localhost:3000/health
```

**Expected response**:
```json
{
  "status": "ok",
  "timestamp": 1705748400000
}
```

## Your First MCP Request

### Step 1: Initialize a Session

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-06-18",
      "clientInfo": {
        "name": "my-client",
        "version": "1.0.0"
      }
    }
  }'
```

**Save the session ID** from the response header `Mcp-Session-Id`.

### Step 2: List Available Tools

```bash
# Replace <SESSION_ID> with your actual session ID
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: <SESSION_ID>" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/list"
  }'
```

### Step 3: Get a Component

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: <SESSION_ID>" \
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
  }'
```

## Using MCP Inspector (Recommended)

The MCP Inspector provides a web UI for testing the server:

```bash
# Start the server
npm run dev

# In another terminal, start the inspector
npx @modelcontextprotocol/inspector http://localhost:3000/mcp
```

Open the URL shown (usually `http://localhost:5173`) in your browser.

## Docker Quick Start

If you prefer using Docker:

```bash
# Copy environment file
cp .env.example .env
# Edit .env with your tokens

# Start everything
docker-compose up -d

# View logs
docker-compose logs -f mcp-server

# Stop everything
docker-compose down
```

## Common Issues

### "Redis connection failed"

**Solution**: Ensure Redis is running:
```bash
redis-cli ping
# Should return: PONG
```

### "GitHub API rate limit exceeded"

**Solution**: 
- Verify your `GITHUB_TOKEN` is set correctly
- Check rate limit status:
  ```bash
  curl -H "Authorization: token $GITHUB_TOKEN" \
    https://api.github.com/rate_limit
  ```

### "Component not found"

**Possible causes**:
1. Component doesn't exist in Element Fusion repository
2. GitHub token lacks access to the repository
3. Component name is misspelled (case-sensitive)

**Solution**: Try a Material UI component first:
```json
{
  "componentName": "Button",
  "includeImports": true
}
```

## Next Steps

1. **Explore the Tools**: Try `search_components` and `get_component_props`
2. **Configure Artifactory**: Add NPM token for Element Fusion package access
3. **Test SSE**: Open an SSE connection for real-time updates
4. **Build Integration**: Use the server in your application

## Development Workflow

```bash
# Install dependencies
npm install

# Run in development (with hot reload)
npm run dev

# Run tests
npm test

# Build for production
npm run build

# Run production build
npm start

# Lint code
npm run lint

# Format code
npm run format
```

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `3000` | Server port |
| `HOST` | No | `0.0.0.0` | Server host |
| `NODE_ENV` | No | `development` | Environment |
| `REDIS_URL` | No | `redis://localhost:6379` | Redis connection |
| `GITHUB_TOKEN` | Yes* | - | GitHub PAT |
| `NPM_TOKEN` | No | - | Artifactory token |
| `LOG_LEVEL` | No | `info` | Log level |

\* Required for Element library integration

## Support

- **Documentation**: See [README.md](./README.md)
- **Issues**: GitHub Issues
- **Questions**: Open a discussion on GitHub

Happy coding! 🚀
