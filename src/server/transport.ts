/**
 * HTTP + SSE transport handlers for MCP protocol
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import { JSONRPCRequest, JSONRPCResponse, JSONRPCError, MCPErrorCode } from '../types/index.js';
import { SessionManager } from './session-manager.js';
import { RedisCache } from '../cache/redis-cache.js';
import { ToolRegistry } from '../tools/index.js';
import { logger } from '../utils/logger.js';

export class MCPTransport {
  constructor(
    private sessionManager: SessionManager,
    private cache: RedisCache,
    private toolRegistry: ToolRegistry,
    private mcpProtocolVersion: string
  ) {}

  /**
   * Handle POST /mcp - JSON-RPC requests
   */
  async handlePost(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = request.body as JSONRPCRequest;
    const sessionId = request.headers['mcp-session-id'] as string | undefined;
    const acceptHeader = request.headers['accept'];

    logger.info('MCP POST request', { method: body.method, sessionId, hasId: !!body.id });

    try {
      // Validate JSON-RPC
      if (body.jsonrpc !== '2.0') {
        return this.sendError(reply, null, MCPErrorCode.InvalidRequest, 'Invalid JSON-RPC version');
      }

      // Handle initialize separately (no session required)
      if (body.method === 'initialize') {
        return await this.handleInitialize(body, reply);
      }

      // Validate session for other methods
      if (!sessionId) {
        return this.sendError(reply, body.id, MCPErrorCode.Unauthorized, 'Missing Mcp-Session-Id header');
      }

      const session = await this.sessionManager.getSession(sessionId);
      if (!session) {
        return this.sendError(reply, body.id, MCPErrorCode.SessionNotFound, 'Session not found');
      }

      // Check rate limit
      const allowed = await this.cache.checkRateLimit(sessionId);
      if (!allowed) {
        return this.sendError(reply, body.id, MCPErrorCode.RateLimitExceeded, 'Rate limit exceeded');
      }

      // Update session activity
      await this.sessionManager.updateActivity(sessionId);

      // Route to appropriate handler
      let result: any;
      switch (body.method) {
        case 'tools/list':
          result = await this.handleToolsList();
          break;
        
        case 'tools/call':
          result = await this.handleToolCall(body.params);
          break;
        
        default:
          return this.sendError(reply, body.id, MCPErrorCode.MethodNotFound, `Method not found: ${body.method}`);
      }

      // Send response based on Accept header
      if (acceptHeader?.includes('text/event-stream')) {
        // Client wants SSE response
        reply.header('Content-Type', 'text/event-stream');
        reply.header('Cache-Control', 'no-cache');
        
        const response: JSONRPCResponse = {
          jsonrpc: '2.0',
          id: body.id!,
          result,
        };

        reply.raw.write(`data: ${JSON.stringify(response)}\n\n`);
        reply.raw.end();
      } else {
        // Standard JSON response
        this.sendResult(reply, body.id, result);
      }
    } catch (error) {
      logger.error('Error handling POST request', error as Error);
      this.sendError(reply, body.id, MCPErrorCode.InternalError, 'Internal server error');
    }
  }

  /**
   * Handle GET /mcp - SSE stream
   */
  async handleGet(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const sessionId = request.headers['mcp-session-id'] as string | undefined;
    const lastEventId = request.headers['last-event-id'] as string | undefined;

    logger.info('MCP GET request (SSE)', { sessionId, lastEventId });

    if (!sessionId) {
      reply.code(401).send({ error: 'Missing Mcp-Session-Id header' });
      return;
    }

    const session = await this.sessionManager.getSession(sessionId);
    if (!session) {
      reply.code(404).send({ error: 'Session not found' });
      return;
    }

    // Setup SSE
    reply.header('Content-Type', 'text/event-stream');
    reply.header('Cache-Control', 'no-cache');
    reply.header('Connection', 'keep-alive');

    // Replay missed messages if resuming
    if (lastEventId) {
      await this.sessionManager.replayMessages(sessionId, lastEventId, reply);
    }

    // Add connection to session manager
    this.sessionManager.addSSEConnection(sessionId, reply, lastEventId);

    // Handle client disconnect
    request.raw.on('close', () => {
      logger.info('SSE connection closed by client', { sessionId });
      this.sessionManager.removeSSEConnection(sessionId, reply);
    });

    // Keep connection open
    await new Promise(() => {}); // Never resolves
  }

  /**
   * Handle DELETE /mcp - Terminate session
   */
  async handleDelete(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const sessionId = request.headers['mcp-session-id'] as string | undefined;

    logger.info('MCP DELETE request', { sessionId });

    if (!sessionId) {
      reply.code(401).send({ error: 'Missing Mcp-Session-Id header' });
      return;
    }

    const session = await this.sessionManager.getSession(sessionId);
    if (!session) {
      reply.code(404).send({ error: 'Session not found' });
      return;
    }

    await this.sessionManager.deleteSession(sessionId);
    reply.code(200).send({ message: 'Session terminated' });
  }

  /**
   * Handle initialize method
   */
  private async handleInitialize(request: JSONRPCRequest, reply: FastifyReply): Promise<void> {
    const session = await this.sessionManager.createSession();

    const result = {
      protocolVersion: this.mcpProtocolVersion,
      capabilities: {
        tools: {},
      },
      serverInfo: {
        name: 'element-ui-mcp-server',
        version: '1.0.0',
      },
    };

    reply.header('Mcp-Session-Id', session.id);
    this.sendResult(reply, request.id, result);
  }

  /**
   * Handle tools/list method
   */
  private async handleToolsList(): Promise<any> {
    const tools = this.toolRegistry.getToolDefinitions();
    return { tools };
  }

  /**
   * Handle tools/call method
   */
  private async handleToolCall(params: any): Promise<any> {
    const { name, arguments: args } = params;

    logger.info('Tool call', { toolName: name, args });

    const result = await this.toolRegistry.executeTool(name, args);

    // Format result according to MCP spec
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  /**
   * Send JSON-RPC success response
   */
  private sendResult(reply: FastifyReply, id: string | number | undefined, result: any): void {
    const response: JSONRPCResponse = {
      jsonrpc: '2.0',
      id: id!,
      result,
    };
    reply.send(response);
  }

  /**
   * Send JSON-RPC error response
   */
  private sendError(
    reply: FastifyReply,
    id: string | number | null | undefined,
    code: MCPErrorCode,
    message: string,
    data?: any
  ): void {
    const error: JSONRPCError = { code, message, data };
    const response: JSONRPCResponse = {
      jsonrpc: '2.0',
      id: id ?? null as any,
      error,
    };
    reply.send(response);
  }
}
