/**
 * Main entry point for the MCP server
 */

import dotenv from 'dotenv';
import { MCPServer } from './server/mcp-server.js';
import { ServerConfig } from './types/index.js';
import { logger } from './utils/logger.js';

// Load environment variables
dotenv.config();

/**
 * Build server configuration from environment variables
 */
function buildConfig(): ServerConfig {
  const config: ServerConfig = {
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0',
    nodeEnv: process.env.NODE_ENV || 'development',
    redis: {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      ttl: parseInt(process.env.REDIS_TTL || '3600', 10),
    },
    github: {
      token: process.env.GITHUB_TOKEN || '',
      repoOwner: process.env.ELEMENT_REPO_OWNER || 'bayer-int',
      repoName: process.env.ELEMENT_REPO_NAME || 'element-fusion',
      branch: process.env.ELEMENT_REPO_BRANCH || 'main',
    },
    npm: {
      registry: process.env.NPM_REGISTRY || '',
      token: process.env.NPM_TOKEN || '',
    },
    security: {
      apiKey: process.env.API_KEY || '',
      allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info',
    },
    mcp: {
      protocolVersion: process.env.MCP_PROTOCOL_VERSION || '2025-06-18',
    },
  };

  // Validate required configuration
  if (!config.github.token && config.nodeEnv === 'production') {
    logger.warn('GITHUB_TOKEN not set - Element library integration will not work');
  }

  if (!config.npm.token && config.nodeEnv === 'production') {
    logger.warn('NPM_TOKEN not set - Artifactory integration will not work');
  }

  return config;
}

/**
 * Main function
 */
async function main() {
  try {
    logger.info('Starting Element UI MCP Server...');

    const config = buildConfig();
    const server = new MCPServer(config);

    await server.start();
  } catch (error) {
    logger.error('Fatal error during startup', error as Error);
    process.exit(1);
  }
}

// Start the server
main();
