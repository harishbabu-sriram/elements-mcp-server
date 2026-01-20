/**
 * Redis caching layer for component metadata and messages
 */

import Redis from 'ioredis';
import { logger } from '../utils/logger.js';
import { ComponentCode, StoredMessage, Session } from '../types/index.js';

export class RedisCache {
  private client: Redis;
  private defaultTTL: number;

  constructor(url: string, ttl: number = 3600) {
    this.client = new Redis(url, {
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
    });

    this.defaultTTL = ttl;

    this.client.on('connect', () => {
      logger.info('Redis connected');
    });

    this.client.on('error', (error) => {
      logger.error('Redis connection error', error);
    });
  }

  // Component Caching
  async getComponent(name: string): Promise<ComponentCode | null> {
    try {
      const cached = await this.client.get(`component:${name}`);
      if (cached) {
        logger.debug('Component cache hit', { componentName: name });
        return JSON.parse(cached);
      }
      logger.debug('Component cache miss', { componentName: name });
      return null;
    } catch (error) {
      logger.error('Failed to get component from cache', error as Error, { componentName: name });
      return null;
    }
  }

  async setComponent(name: string, component: ComponentCode, ttl?: number): Promise<void> {
    try {
      await this.client.setex(
        `component:${name}`,
        ttl || this.defaultTTL,
        JSON.stringify(component)
      );
      logger.debug('Component cached', { componentName: name });
    } catch (error) {
      logger.error('Failed to cache component', error as Error, { componentName: name });
    }
  }

  // Session Management
  async getSession(sessionId: string): Promise<Session | null> {
    try {
      const session = await this.client.get(`session:${sessionId}`);
      return session ? JSON.parse(session) : null;
    } catch (error) {
      logger.error('Failed to get session', error as Error, { sessionId });
      return null;
    }
  }

  async setSession(session: Session, ttl?: number): Promise<void> {
    try {
      await this.client.setex(
        `session:${session.id}`,
        ttl || this.defaultTTL,
        JSON.stringify(session)
      );
    } catch (error) {
      logger.error('Failed to set session', error as Error, { sessionId: session.id });
    }
  }

  async updateSessionActivity(sessionId: string): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (session) {
        session.lastActivity = Date.now();
        await this.setSession(session);
      }
    } catch (error) {
      logger.error('Failed to update session activity', error as Error, { sessionId });
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    try {
      await this.client.del(`session:${sessionId}`);
      // Also delete all messages for this session
      const messageKeys = await this.client.keys(`message:${sessionId}:*`);
      if (messageKeys.length > 0) {
        await this.client.del(...messageKeys);
      }
      logger.info('Session deleted', { sessionId });
    } catch (error) {
      logger.error('Failed to delete session', error as Error, { sessionId });
    }
  }

  // Message Storage (for SSE resumability)
  async storeMessage(message: StoredMessage): Promise<void> {
    try {
      const key = `message:${message.sessionId}:${message.id}`;
      await this.client.setex(key, this.defaultTTL, JSON.stringify(message));
      
      // Add to sorted set for ordered retrieval
      await this.client.zadd(
        `messages:${message.sessionId}`,
        message.timestamp,
        message.id
      );
    } catch (error) {
      logger.error('Failed to store message', error as Error, { messageId: message.id });
    }
  }

  async getMessagesAfter(sessionId: string, lastEventId: string): Promise<StoredMessage[]> {
    try {
      // Get the timestamp of the last event
      const lastMessage = await this.client.get(`message:${sessionId}:${lastEventId}`);
      const lastTimestamp = lastMessage ? JSON.parse(lastMessage).timestamp : 0;

      // Get all message IDs after this timestamp
      const messageIds = await this.client.zrangebyscore(
        `messages:${sessionId}`,
        lastTimestamp + 1,
        '+inf'
      );

      // Fetch all messages
      const messages: StoredMessage[] = [];
      for (const id of messageIds) {
        const msg = await this.client.get(`message:${sessionId}:${id}`);
        if (msg) {
          messages.push(JSON.parse(msg));
        }
      }

      return messages;
    } catch (error) {
      logger.error('Failed to get messages after event', error as Error, { sessionId, lastEventId });
      return [];
    }
  }

  // Rate Limiting
  async checkRateLimit(sessionId: string, maxRequests: number = 100, windowSeconds: number = 60): Promise<boolean> {
    try {
      const key = `ratelimit:${sessionId}`;
      const count = await this.client.incr(key);
      
      if (count === 1) {
        await this.client.expire(key, windowSeconds);
      }

      return count <= maxRequests;
    } catch (error) {
      logger.error('Failed to check rate limit', error as Error, { sessionId });
      return true; // Allow on error
    }
  }

  // Cleanup
  async close(): Promise<void> {
    await this.client.quit();
    logger.info('Redis connection closed');
  }
}
