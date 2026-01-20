/**
 * Main MCP server setup with Fastify
 */

import Fastify, { FastifyInstance } from 'fastify';
import { ServerConfig } from '../types/index.js';
import { RedisCache } from '../cache/redis-cache.js';
import { GitHubClient } from '../integrations/github-client.js';
import { NPMClient } from '../integrations/npm-client.js';
import { ElementLibraryIntegration } from '../integrations/element-library.js';
import { MaterialUIIntegration } from '../integrations/material-ui.js';
import { ToolRegistry } from '../tools/index.js';
import { SessionManager } from './session-manager.js';
import { MCPTransport } from './transport.js';
import { logger } from '../utils/logger.js';

export class MCPServer {
  private app: FastifyInstance;
  private cache: RedisCache;
  private sessionManager: SessionManager;
  private transport: MCPTransport;
  private config: ServerConfig;

  constructor(config: ServerConfig) {
    this.config = config;
    this.app = Fastify({
      logger: false, // Use our custom logger
      trustProxy: true,
    });

    // Initialize cache
    this.cache = new RedisCache(config.redis.url, config.redis.ttl);

    // Initialize session manager
    this.sessionManager = new SessionManager(this.cache);

    // Initialize integrations
    const githubClient = new GitHubClient(
      config.github.token,
      config.github.repoOwner,
      config.github.repoName,
      config.github.branch
    );

    const npmClient = new NPMClient(config.npm.registry, config.npm.token);

    const elementLibrary = new ElementLibraryIntegration(githubClient, npmClient);
    const muiLibrary = new MaterialUIIntegration();

    // Initialize tool registry
    const toolRegistry = new ToolRegistry(this.cache, elementLibrary, muiLibrary);

    // Initialize transport
    this.transport = new MCPTransport(
      this.sessionManager,
      this.cache,
      toolRegistry,
      config.mcp.protocolVersion
    );

    this.setupMiddleware();
    this.setupRoutes();
    this.setupShutdownHandlers();
  }

  /**
   * Setup middleware
   */
  private setupMiddleware(): void {
    // CORS
    this.app.addHook('onRequest', async (request, reply) => {
      const origin = request.headers.origin;
      
      if (origin && this.config.security.allowedOrigins.includes(origin)) {
        reply.header('Access-Control-Allow-Origin', origin);
        reply.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        reply.header('Access-Control-Allow-Headers', 'Content-Type, Mcp-Session-Id, Last-Event-ID, Accept');
        reply.header('Access-Control-Expose-Headers', 'Mcp-Session-Id');
      }

      if (request.method === 'OPTIONS') {
        reply.code(200).send();
      }
    });

    // Security - Validate Origin (prevent DNS rebinding)
    this.app.addHook('preHandler', async (request, reply) => {
      const origin = request.headers.origin;
      const host = request.headers.host;

      // Skip for local development
      if (this.config.nodeEnv === 'development') {
        return;
      }

      if (origin && !this.config.security.allowedOrigins.includes(origin)) {
        reply.code(403).send({ error: 'Forbidden origin' });
        return;
      }
    });

    // Request logging
    this.app.addHook('onRequest', async (request, reply) => {
      const correlationId = request.headers['x-correlation-id'] as string || Math.random().toString(36).substring(7);
      (request as any).correlationId = correlationId;
      
      logger.info('Request received', {
        correlationId,
        method: request.method,
        url: request.url,
        ip: request.ip,
      });
    });

    // Response logging
    this.app.addHook('onResponse', async (request, reply) => {
      const correlationId = (request as any).correlationId;
      logger.info('Response sent', {
        correlationId,
        statusCode: reply.statusCode,
        responseTime: reply.getResponseTime(),
      });
    });

    // Error handling
    this.app.setErrorHandler((error, request, reply) => {
      const correlationId = (request as any).correlationId;
      logger.error('Request error', error, { correlationId, url: request.url });
      
      reply.code(500).send({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32603,
          message: 'Internal server error',
        },
      });
    });
  }

  /**
   * Setup routes
   */
  private setupRoutes(): void {
    // Health check
    this.app.get('/health', async (request, reply) => {
      reply.send({ status: 'ok', timestamp: Date.now() });
    });

    // MCP endpoint - POST
    this.app.post('/mcp', async (request, reply) => {
      await this.transport.handlePost(request, reply);
    });

    // MCP endpoint - GET (SSE)
    this.app.get('/mcp', async (request, reply) => {
      await this.transport.handleGet(request, reply);
    });

    // MCP endpoint - DELETE
    this.app.delete('/mcp', async (request, reply) => {
      await this.transport.handleDelete(request, reply);
    });

    // Root endpoint
    this.app.get('/', async (request, reply) => {
      reply.send({
        name: 'Element UI MCP Server',
        version: '1.0.0',
        protocol: this.config.mcp.protocolVersion,
        endpoints: {
          mcp: '/mcp',
          health: '/health',
        },
      });
    });
  }

  /**
   * Setup graceful shutdown handlers
   */
  private setupShutdownHandlers(): void {
    const shutdown = async (signal: string) => {
      logger.info(`${signal} received, shutting down gracefully`);

      try {
        // Close Fastify server
        await this.app.close();
        
        // Cleanup session manager
        await this.sessionManager.cleanup();
        
        // Close Redis
        await this.cache.close();

        logger.info('Shutdown complete');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown', error as Error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }

  /**
   * Start the server
   */
  async start(): Promise<void> {
    try {
      await this.app.listen({
        port: this.config.port,
        host: this.config.host,
      });

      logger.info('MCP Server started', {
        port: this.config.port,
        host: this.config.host,
        nodeEnv: this.config.nodeEnv,
      });
    } catch (error) {
      logger.error('Failed to start server', error as Error);
      process.exit(1);
    }
  }

  /**
   * Get Fastify instance (for testing)
   */
  getApp(): FastifyInstance {
    return this.app;
  }
}
