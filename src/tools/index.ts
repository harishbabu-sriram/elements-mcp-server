/**
 * Tool registration and management
 */

import { GetComponentTool } from './get-component.js';
import { SearchComponentsTool } from './search-components.js';
import { GetComponentPropsTool } from './get-props.js';
import { RedisCache } from '../cache/redis-cache.js';
import { ElementLibraryIntegration } from '../integrations/element-library.js';
import { MaterialUIIntegration } from '../integrations/material-ui.js';

export class ToolRegistry {
  private getComponentTool: GetComponentTool;
  private searchComponentsTool: SearchComponentsTool;
  private getComponentPropsTool: GetComponentPropsTool;

  constructor(
    cache: RedisCache,
    elementLibrary: ElementLibraryIntegration,
    muiLibrary: MaterialUIIntegration
  ) {
    this.getComponentTool = new GetComponentTool(cache, elementLibrary, muiLibrary);
    this.searchComponentsTool = new SearchComponentsTool(elementLibrary, muiLibrary);
    this.getComponentPropsTool = new GetComponentPropsTool(elementLibrary);
  }

  /**
   * Get all tool definitions for MCP tools/list
   */
  getToolDefinitions() {
    return [
      this.getComponentTool.getDefinition(),
      this.searchComponentsTool.getDefinition(),
      this.getComponentPropsTool.getDefinition(),
    ];
  }

  /**
   * Execute a tool by name
   */
  async executeTool(name: string, args: any): Promise<any> {
    switch (name) {
      case 'get_ui_component':
        return await this.getComponentTool.execute(args);
      
      case 'search_components':
        return await this.searchComponentsTool.execute(args);
      
      case 'get_component_props':
        return await this.getComponentPropsTool.execute(args);
      
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }
}
