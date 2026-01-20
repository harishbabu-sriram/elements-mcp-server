/**
 * Session and SSE connection management
 */

import { v4 as uuidv4 } from 'uuid';
import { FastifyReply } from 'fastify';
import { Session, SSEConnection, StoredMessage } from '../types/index.js';
import { RedisCache } from '../cache/redis-cache.js';
import { logger } from '../utils/logger.js';

export class SessionManager {
  private sseConnections: Map<string, SSEConnection[]> = new Map();
  private heartbeatIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor(private cache: RedisCache) {}

  /**
   * Create a new session
   */
  async createSession(): Promise<Session> {
    const session: Session = {
      id: uuidv4(),
      createdAt: Date.now(),
      lastActivity: Date.now(),
    };

    await this.cache.setSession(session);
    logger.info('Session created', { sessionId: session.id });

    return session;
  }

  /**
   * Get session by ID
   */
  async getSession(sessionId: string): Promise<Session | null> {
    return await this.cache.getSession(sessionId);
  }

  /**
   * Update session activity timestamp
   */
  async updateActivity(sessionId: string): Promise<void> {
    await this.cache.updateSessionActivity(sessionId);
  }

  /**
   * Delete session and clean up all associated data
   */
  async deleteSession(sessionId: string): Promise<void> {
    // Close all SSE connections for this session
    const connections = this.sseConnections.get(sessionId) || [];
    for (const conn of connections) {
      this.closeSSEConnection(conn.response);
    }
    this.sseConnections.delete(sessionId);

    // Clear heartbeat interval
    const interval = this.heartbeatIntervals.get(sessionId);
    if (interval) {
      clearInterval(interval);
      this.heartbeatIntervals.delete(sessionId);
    }

    // Delete from Redis
    await this.cache.deleteSession(sessionId);
    logger.info('Session deleted', { sessionId });
  }

  /**
   * Add SSE connection for a session
   */
  addSSEConnection(sessionId: string, response: FastifyReply, lastEventId?: string): void {
    const connection: SSEConnection = {
      sessionId,
      response,
      lastEventId,
      createdAt: Date.now(),
    };

    const connections = this.sseConnections.get(sessionId) || [];
    connections.push(connection);
    this.sseConnections.set(sessionId, connections);

    // Setup heartbeat
    this.setupHeartbeat(sessionId, response);

    logger.info('SSE connection added', { sessionId, lastEventId });
  }

  /**
   * Remove SSE connection
   */
  removeSSEConnection(sessionId: string, response: FastifyReply): void {
    const connections = this.sseConnections.get(sessionId) || [];
    const filtered = connections.filter(conn => conn.response !== response);
    
    if (filtered.length === 0) {
      this.sseConnections.delete(sessionId);
      
      // Clear heartbeat if no connections remain
      const interval = this.heartbeatIntervals.get(sessionId);
      if (interval) {
        clearInterval(interval);
        this.heartbeatIntervals.delete(sessionId);
      }
    } else {
      this.sseConnections.set(sessionId, filtered);
    }

    logger.info('SSE connection removed', { sessionId });
  }

  /**
   * Send SSE message to all connections for a session
   */
  async sendSSEMessage(sessionId: string, data: any, eventId?: string): Promise<void> {
    const connections = this.sseConnections.get(sessionId) || [];
    const messageId = eventId || uuidv4();

    // Store message for resumability
    const message: StoredMessage = {
      id: messageId,
      sessionId,
      data,
      timestamp: Date.now(),
    };
    await this.cache.storeMessage(message);

    // Send to all active connections
    for (const conn of connections) {
      this.sendToConnection(conn.response, data, messageId);
    }

    logger.debug('SSE message sent', { sessionId, messageId, connectionCount: connections.length });
  }

  /**
   * Send message to a single SSE connection
   */
  private sendToConnection(response: FastifyReply, data: any, eventId: string): void {
    try {
      const payload = JSON.stringify(data);
      response.raw.write(`id: ${eventId}\n`);
      response.raw.write(`data: ${payload}\n\n`);
    } catch (error) {
      logger.error('Failed to send SSE message', error as Error);
    }
  }

  /**
   * Close SSE connection
   */
  private closeSSEConnection(response: FastifyReply): void {
    try {
      if (!response.raw.writableEnded) {
        response.raw.end();
      }
    } catch (error) {
      logger.error('Failed to close SSE connection', error as Error);
    }
  }

  /**
   * Setup heartbeat for SSE connection (keep-alive)
   */
  private setupHeartbeat(sessionId: string, response: FastifyReply): void {
    // Only setup one heartbeat per session
    if (this.heartbeatIntervals.has(sessionId)) {
      return;
    }

    const interval = setInterval(() => {
      const connections = this.sseConnections.get(sessionId) || [];
      for (const conn of connections) {
        try {
          conn.response.raw.write(': heartbeat\n\n');
        } catch (error) {
          logger.error('Heartbeat failed', error as Error, { sessionId });
          this.removeSSEConnection(sessionId, conn.response);
        }
      }
    }, 30000); // 30 seconds

    this.heartbeatIntervals.set(sessionId, interval);
  }

  /**
   * Replay missed messages for resumability
   */
  async replayMessages(sessionId: string, lastEventId: string, response: FastifyReply): Promise<void> {
    const messages = await this.cache.getMessagesAfter(sessionId, lastEventId);
    
    logger.info('Replaying messages', { sessionId, lastEventId, count: messages.length });

    for (const message of messages) {
      this.sendToConnection(response, message.data, message.id);
    }
  }

  /**
   * Get active connections count
   */
  getActiveConnectionsCount(sessionId: string): number {
    return (this.sseConnections.get(sessionId) || []).length;
  }

  /**
   * Cleanup on shutdown
   */
  async cleanup(): Promise<void> {
    // Close all connections
    for (const [sessionId, connections] of this.sseConnections.entries()) {
      for (const conn of connections) {
        this.closeSSEConnection(conn.response);
      }
    }

    // Clear all intervals
    for (const interval of this.heartbeatIntervals.values()) {
      clearInterval(interval);
    }

    this.sseConnections.clear();
    this.heartbeatIntervals.clear();

    logger.info('Session manager cleanup completed');
  }
}
