/**
 * get_component_props tool implementation
 */

import { GetComponentPropsInput, ComponentProp } from '../types/index.js';
import { ElementLibraryIntegration } from '../integrations/element-library.js';
import { logger } from '../utils/logger.js';

export class GetComponentPropsTool {
  constructor(
    private elementLibrary: ElementLibraryIntegration
  ) {}

  /**
   * Tool definition for MCP
   */
  getDefinition() {
    return {
      name: 'get_component_props',
      description: 'Get TypeScript prop definitions for a component. Returns detailed information about component props including types, required status, and descriptions.',
      inputSchema: {
        type: 'object',
        properties: {
          componentName: {
            type: 'string',
            description: 'Component name',
          },
          library: {
            type: 'string',
            enum: ['element', 'mui'],
            description: 'Which library the component belongs to',
          },
        },
        required: ['componentName', 'library'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: GetComponentPropsInput): Promise<ComponentProp[] | null> {
    const { componentName, library } = input;

    logger.info('Getting component props', { componentName, library });

    try {
      if (library === 'element') {
        const props = await this.elementLibrary.getComponentProps(componentName);
        
        if (!props) {
          logger.warn('Component props not found', { componentName, library });
          return null;
        }

        logger.info('Component props retrieved', { componentName, propsCount: props.length });
        return props;
      } else {
        // For Material UI, we would need to access the TypeScript definitions
        // This is a simplified implementation
        logger.warn('Material UI props extraction not fully implemented', { componentName });
        return [];
      }
    } catch (error) {
      logger.error('Failed to get component props', error as Error, { componentName });
      throw error;
    }
  }
}
