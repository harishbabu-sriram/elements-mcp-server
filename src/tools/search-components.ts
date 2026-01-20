/**
 * search_components tool implementation
 */

import { SearchComponentsInput, ComponentMetadata } from '../types/index.js';
import { ElementLibraryIntegration } from '../integrations/element-library.js';
import { MaterialUIIntegration } from '../integrations/material-ui.js';
import { logger } from '../utils/logger.js';

export class SearchComponentsTool {
  constructor(
    private elementLibrary: ElementLibraryIntegration,
    private muiLibrary: MaterialUIIntegration
  ) {}

  /**
   * Tool definition for MCP
   */
  getDefinition() {
    return {
      name: 'search_components',
      description: 'Search available components across Element library and Material UI. Returns a list of matching components with descriptions.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search query (component name or keyword)',
          },
          category: {
            type: 'string',
            description: 'Component category (optional, e.g., input, layout, navigation)',
          },
          library: {
            type: 'string',
            enum: ['element', 'mui', 'all'],
            description: 'Which library to search in',
            default: 'all',
          },
        },
        required: ['query'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: SearchComponentsInput): Promise<ComponentMetadata[]> {
    const { query, library = 'all' } = input;

    logger.info('Searching components', { query, library });

    try {
      const results: ComponentMetadata[] = [];

      // Search Element library
      if (library === 'element' || library === 'all') {
        const elementResults = await this.elementLibrary.searchComponents(query);
        results.push(...elementResults);
      }

      // Search Material UI
      if (library === 'mui' || library === 'all') {
        const muiResults = await this.muiLibrary.searchComponents(query);
        results.push(...muiResults);
      }

      logger.info('Search completed', { query, resultCount: results.length });
      return results;
    } catch (error) {
      logger.error('Failed to search components', error as Error, { query });
      throw error;
    }
  }
}
