# Element UI MCP Server

Production-ready Model Context Protocol (MCP) server for UI component libraries, providing React/Next.js component code from Element Fusion and Material UI.

## Features

- **HTTP + SSE Transport**: Full MCP protocol support with Server-Sent Events for real-time updates
- **Dual Library Support**: Primary source from Element Fusion (`@bayer-int/element-fusion`), fallback to Material UI
- **Smart Caching**: Redis-based caching with TTL for component code
- **Session Management**: UUID-based sessions with automatic cleanup
- **Rate Limiting**: Per-session rate limiting to prevent abuse
- **Resumable Connections**: SSE connections support `Last-Event-ID` for message replay
- **TypeScript Props Extraction**: AST parsing for component prop types
- **Production Ready**: Docker support, health checks, graceful shutdown

## Architecture

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │ HTTP + SSE
       ▼
┌─────────────────────────────────┐
│      Fastify Server             │
│  ┌───────────────────────────┐  │
│  │   MCP Transport Layer     │  │
│  │  (POST/GET/DELETE /mcp)   │  │
│  └───────────┬───────────────┘  │
│              │                   │
│  ┌───────────▼───────────────┐  │
│  │   Session Manager         │  │
│  │  - UUID Sessions          │  │
│  │  - SSE Connections        │  │
│  │  - Heartbeat (30s)        │  │
│  └───────────┬───────────────┘  │
│              │                   │
│  ┌───────────▼───────────────┐  │
│  │   Tool Registry           │  │
│  │  - get_ui_component       │  │
│  │  - search_components      │  │
│  │  - get_component_props    │  │
│  └───────────┬───────────────┘  │
└──────────────┼───────────────────┘
               │
       ┌───────┼───────┐
       │       │       │
       ▼       ▼       ▼
  ┌────────┐ ┌──────┐ ┌──────┐
  │ Redis  │ │GitHub│ │ MUI  │
  │ Cache  │ │ API  │ │ NPM  │
  └────────┘ └──────┘ └──────┘
```

## Installation

### Prerequisites

- Node.js 20+
- Redis 7+
- GitHub Personal Access Token
- Artifactory NPM Token (for Element Fusion)

### Local Setup

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd elements-mcp-server
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   ```

4. **Start Redis** (if not using Docker):
   ```bash
   redis-server
   ```

5. **Run in development**:
   ```bash
   npm run dev
   ```

### Docker Setup

1. **Configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   ```

2. **Start with Docker Compose**:
   ```bash
   docker-compose up -d
   ```

3. **Check logs**:
   ```bash
   docker-compose logs -f mcp-server
   ```

## Configuration

Create a `.env` file based on `.env.example`:

```env
# Server
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Redis
REDIS_URL=redis://localhost:6379
REDIS_TTL=3600

# GitHub
GITHUB_TOKEN=ghp_your_token_here
ELEMENT_REPO_OWNER=bayer-int
ELEMENT_REPO_NAME=element-fusion
ELEMENT_REPO_BRANCH=main

# NPM/Artifactory
NPM_REGISTRY=https://artifactory.bayer.com/artifactory/api/npm/npm-platforms-engineering/
NPM_TOKEN=your_artifactory_token_here

# Security
API_KEY=your_api_key_here
ALLOWED_ORIGINS=http://localhost:3000,https://your-domain.com

# Logging
LOG_LEVEL=info

# MCP Protocol
MCP_PROTOCOL_VERSION=2025-06-18
```

## MCP Protocol Usage

### 1. Initialize Session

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
        "name": "example-client",
        "version": "1.0.0"
      }
    }
  }'
```

Response includes `Mcp-Session-Id` header.

### 2. List Available Tools

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: <session-id>" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/list"
  }'
```

### 3. Call a Tool

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Mcp-Session-Id: <session-id>" \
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

### 4. Open SSE Connection

```bash
curl -N -H "Mcp-Session-Id: <session-id>" \
  http://localhost:3000/mcp
```

### 5. Terminate Session

```bash
curl -X DELETE http://localhost:3000/mcp \
  -H "Mcp-Session-Id: <session-id>"
```

## Available Tools

### 1. get_ui_component

Get formatted React/Next.js component code.

**Input**:
```json
{
  "componentName": "Button",
  "variant": "contained",
  "includeImports": true,
  "includeStyles": true
}
```

**Output**:
```json
{
  "code": "import React from 'react';\nimport Button from '@mui/material/Button';\n\nexport default function Example() {\n  return <Button variant=\"contained\">Click Me</Button>;\n}",
  "imports": ["import React from 'react';", "import Button from '@mui/material/Button';"],
  "metadata": {
    "name": "Button",
    "library": "mui",
    "variant": "contained",
    "source": "npm"
  },
  "examples": ["<Button variant=\"contained\">Primary</Button>"]
}
```

### 2. search_components

Search components across libraries.

**Input**:
```json
{
  "query": "button",
  "library": "all"
}
```

**Output**:
```json
[
  {
    "name": "Button",
    "library": "mui",
    "description": "Material UI Button component",
    "source": "npm"
  }
]
```

### 3. get_component_props

Get TypeScript prop definitions.

**Input**:
```json
{
  "componentName": "Button",
  "library": "element"
}
```

**Output**:
```json
[
  {
    "name": "variant",
    "type": "\"contained\" | \"outlined\" | \"text\"",
    "required": false,
    "description": "Button variant style"
  }
]
```

## Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
npm run test:integration
```

### Manual Testing with MCP Inspector

```bash
# Start server
npm run dev

# In another terminal
npx @modelcontextprotocol/inspector http://localhost:3000/mcp
```

## Component Resolution Pipeline

The server uses a cascading resolution strategy:

1. **Redis Cache**: Check if component is cached (TTL: 1 hour)
2. **Element Library (GitHub)**: Query GitHub API for latest component code
3. **Element Library (Artifactory)**: Fallback to NPM package
4. **Material UI**: Final fallback to Material UI components

## API Endpoints

- `GET /` - Server info
- `GET /health` - Health check
- `POST /mcp` - MCP JSON-RPC requests
- `GET /mcp` - MCP SSE stream
- `DELETE /mcp` - Terminate session

## Development

### Project Structure

```
src/
├── index.ts                 # Entry point
├── server/
│   ├── mcp-server.ts       # Fastify server setup
│   ├── session-manager.ts  # Session & SSE management
│   └── transport.ts        # MCP protocol handlers
├── tools/
│   ├── get-component.ts    # Component retrieval tool
│   ├── search-components.ts # Component search tool
│   ├── get-props.ts        # Props extraction tool
│   └── index.ts            # Tool registry
├── integrations/
│   ├── element-library.ts  # Element Fusion integration
│   ├── material-ui.ts      # Material UI integration
│   ├── github-client.ts    # GitHub API client
│   ├── npm-client.ts       # NPM/Artifactory client
│   └── ast-parser.ts       # TypeScript AST parser
├── cache/
│   └── redis-cache.ts      # Redis caching layer
├── types/
│   └── index.ts            # TypeScript types
└── utils/
    ├── logger.ts           # Logging utility
    └── formatter.ts        # Code formatting
```

### Scripts

- `npm run dev` - Development with hot reload
- `npm run build` - Build TypeScript
- `npm start` - Start production server
- `npm test` - Run tests
- `npm run lint` - Lint code
- `npm run format` - Format code

## Security

- **Origin Validation**: Prevents DNS rebinding attacks
- **CORS**: Configurable allowed origins
- **Rate Limiting**: 100 requests per minute per session
- **Session Expiry**: 1-hour TTL with automatic cleanup
- **API Key**: Optional authentication header

## Monitoring

### Health Check

```bash
curl http://localhost:3000/health
```

### Logs

Structured JSON logs with correlation IDs:

```json
{
  "timestamp": "2026-01-20T10:30:00.000Z",
  "level": "info",
  "message": "Request received",
  "correlationId": "abc123",
  "sessionId": "uuid-here"
}
```

### Metrics (Future)

- Tool call count by type
- Cache hit rate
- Average response time
- Active sessions count

## Troubleshooting

### Redis Connection Failed

```bash
# Check Redis is running
redis-cli ping

# Check connection string
echo $REDIS_URL
```

### GitHub API Rate Limit

```bash
# Check rate limit status
curl -H "Authorization: token $GITHUB_TOKEN" \
  https://api.github.com/rate_limit
```

### Component Not Found

1. Check GitHub token has read access to repository
2. Verify component exists in `src/components/` or `components/`
3. Check component name spelling (case-sensitive)

## License

MIT

## Support

For issues and questions, please open a GitHub issue or contact the development team.
