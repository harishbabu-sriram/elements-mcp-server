/**
 * Integration tests for MCP server
 */

import { MCPServer } from '../src/server/mcp-server.js';
import { ServerConfig } from '../src/types/index.js';

describe('MCP Server Integration Tests', () => {
  let server: MCPServer;
  let sessionId: string;

  const testConfig: ServerConfig = {
    port: 3001,
    host: '127.0.0.1',
    nodeEnv: 'test',
    redis: {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      ttl: 3600,
    },
    github: {
      token: process.env.GITHUB_TOKEN || '',
      repoOwner: 'bayer-int',
      repoName: 'element-fusion',
      branch: 'main',
    },
    npm: {
      registry: process.env.NPM_REGISTRY || '',
      token: process.env.NPM_TOKEN || '',
    },
    security: {
      apiKey: 'test-api-key',
      allowedOrigins: ['http://localhost:3001'],
    },
    logging: {
      level: 'error',
    },
    mcp: {
      protocolVersion: '2025-06-18',
    },
  };

  beforeAll(async () => {
    server = new MCPServer(testConfig);
    await server.start();
  });

  afterAll(async () => {
    await server.getApp().close();
  });

  describe('Health Check', () => {
    it('should return 200 OK', async () => {
      const response = await server.getApp().inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body)).toHaveProperty('status', 'ok');
    });
  });

  describe('Initialize Session', () => {
    it('should create a new session', async () => {
      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-06-18',
            clientInfo: {
              name: 'test-client',
              version: '1.0.0',
            },
          },
        }),
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers).toHaveProperty('mcp-session-id');
      
      sessionId = response.headers['mcp-session-id'] as string;
      
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('jsonrpc', '2.0');
      expect(body).toHaveProperty('id', 1);
      expect(body.result).toHaveProperty('protocolVersion', '2025-06-18');
    });
  });

  describe('Tools List', () => {
    it('should return available tools', async () => {
      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
          'Mcp-Session-Id': sessionId,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/list',
        }),
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body.result).toHaveProperty('tools');
      expect(Array.isArray(body.result.tools)).toBe(true);
      expect(body.result.tools.length).toBe(3);
      
      const toolNames = body.result.tools.map((t: any) => t.name);
      expect(toolNames).toContain('get_ui_component');
      expect(toolNames).toContain('search_components');
      expect(toolNames).toContain('get_component_props');
    });
  });

  describe('Get Component Tool', () => {
    it('should retrieve a Material UI component', async () => {
      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
          'Mcp-Session-Id': sessionId,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: {
            name: 'get_ui_component',
            arguments: {
              componentName: 'Button',
              includeImports: true,
            },
          },
        }),
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('result');
      expect(body.result).toHaveProperty('content');
      expect(Array.isArray(body.result.content)).toBe(true);
      
      const content = JSON.parse(body.result.content[0].text);
      expect(content).toHaveProperty('code');
      expect(content).toHaveProperty('imports');
      expect(content.metadata).toHaveProperty('name', 'Button');
    });
  });

  describe('Search Components Tool', () => {
    it('should search for components', async () => {
      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
          'Mcp-Session-Id': sessionId,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: {
            name: 'search_components',
            arguments: {
              query: 'button',
              library: 'all',
            },
          },
        }),
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      const results = JSON.parse(body.result.content[0].text);
      
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]).toHaveProperty('name');
      expect(results[0]).toHaveProperty('library');
    });
  });

  describe('Session Termination', () => {
    it('should delete a session', async () => {
      const response = await server.getApp().inject({
        method: 'DELETE',
        url: '/mcp',
        headers: {
          'Mcp-Session-Id': sessionId,
        },
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('message', 'Session terminated');
    });

    it('should fail to use deleted session', async () => {
      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
          'Mcp-Session-Id': sessionId,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/list',
        }),
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('error');
      expect(body.error.code).toBe(-32001); // SessionNotFound
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid JSON-RPC', async () => {
      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '1.0', // Invalid version
          id: 1,
          method: 'initialize',
        }),
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('error');
      expect(body.error.code).toBe(-32600); // InvalidRequest
    });

    it('should handle unknown method', async () => {
      // Create a new session first
      const initResponse = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {},
        }),
      });

      const newSessionId = initResponse.headers['mcp-session-id'] as string;

      const response = await server.getApp().inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'Content-Type': 'application/json',
          'Mcp-Session-Id': newSessionId,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'unknown/method',
        }),
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('error');
      expect(body.error.code).toBe(-32601); // MethodNotFound
    });
  });
});
