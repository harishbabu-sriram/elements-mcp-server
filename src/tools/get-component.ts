/**
 * get_ui_component tool implementation
 */

import { GetComponentInput, ComponentCode } from '../types/index.js';
import { RedisCache } from '../cache/redis-cache.js';
import { ElementLibraryIntegration } from '../integrations/element-library.js';
import { MaterialUIIntegration } from '../integrations/material-ui.js';
import { logger } from '../utils/logger.js';

export class GetComponentTool {
  constructor(
    private cache: RedisCache,
    private elementLibrary: ElementLibraryIntegration,
    private muiLibrary: MaterialUIIntegration
  ) {}

  /**
   * Tool definition for MCP
   */
  getDefinition() {
    return {
      name: 'get_ui_component',
      description: 'Get React/Next.js component code from Element library or Material UI. Returns formatted, production-ready component code with imports and examples.',
      inputSchema: {
        type: 'object',
        properties: {
          componentName: {
            type: 'string',
            description: 'Component name (e.g., Button, Card, TextField)',
          },
          variant: {
            type: 'string',
            description: 'Component variant (optional, e.g., contained, outlined)',
          },
          includeImports: {
            type: 'boolean',
            description: 'Include import statements in the code',
            default: true,
          },
          includeStyles: {
            type: 'boolean',
            description: 'Include styling code',
            default: true,
          },
        },
        required: ['componentName'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: GetComponentInput): Promise<ComponentCode | null> {
    const { componentName } = input;

    logger.info('Getting component', { componentName });

    try {
      // 1. Check Redis cache
      const cached = await this.cache.getComponent(componentName);
      if (cached) {
        logger.info('Component retrieved from cache', { componentName, source: 'cache' });
        return { ...cached, metadata: { ...cached.metadata, source: 'cache' } };
      }

      // 2. Try Element library (GitHub)
      const elementComponent = await this.elementLibrary.getComponent(input);
      if (elementComponent) {
        await this.cache.setComponent(componentName, elementComponent);
        logger.info('Component retrieved from Element library', { componentName, source: 'github' });
        return elementComponent;
      }

      // 3. Fallback to Material UI
      const muiComponent = await this.muiLibrary.getComponent(input);
      if (muiComponent) {
        logger.info('Component retrieved from Material UI', { componentName, source: 'npm' });
        return muiComponent;
      }

      logger.warn('Component not found in any library', { componentName });
      return null;
    } catch (error) {
      logger.error('Failed to get component', error as Error, { componentName });
      throw error;
    }
  }
}
