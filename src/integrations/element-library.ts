/**
 * Element Fusion library integration (primary source)
 */

import { ComponentCode, ComponentMetadata, GetComponentInput } from '../types/index.js';
import { GitHubClient } from './github-client.js';
import { NPMClient } from './npm-client.js';
import { astParser } from './ast-parser.js';
import { logger } from '../utils/logger.js';
import { formatter } from '../utils/formatter.js';

export class ElementLibraryIntegration {
  private githubClient: GitHubClient;
  private npmClient: NPMClient;
  private packageName = '@bayer-int/element-fusion';

  constructor(githubClient: GitHubClient, npmClient: NPMClient) {
    this.githubClient = githubClient;
    this.npmClient = npmClient;
  }

  /**
   * Get component from Element library (cascading: GitHub -> NPM)
   */
  async getComponent(input: GetComponentInput): Promise<ComponentCode | null> {
    const { componentName, variant, includeImports = true, includeStyles = true } = input;

    logger.info('Attempting to get component from Element library', { componentName });

    // Try GitHub first (most up-to-date)
    let componentFile = await this.githubClient.findComponent(componentName);
    let source: 'github' | 'artifactory' = 'github';

    // Fallback to NPM package
    if (!componentFile) {
      logger.warn('Component not found in GitHub, trying NPM', { componentName });
      // Note: NPM tarball extraction would be needed here
      // For now, we'll just log and return null
      logger.warn('NPM tarball extraction not implemented yet', { componentName });
      return null;
    }

    try {
      // Extract props using AST parser
      const props = astParser.parseComponentProps(componentFile.content, componentName);

      // Build metadata
      const metadata: ComponentMetadata = {
        name: componentName,
        library: 'element',
        variant,
        description: `Element Fusion ${componentName} component`,
        props,
        source,
      };

      // Generate imports
      const imports = formatter.generateImports(componentName, 'element');

      // Format the code
      const fullCode = await formatter.buildCompleteComponent(
        componentFile.content,
        imports,
        includeImports,
        includeStyles
      );

      // Generate examples
      const examples = [formatter.generateExample(componentName)];

      return {
        code: fullCode,
        imports,
        metadata,
        examples,
      };
    } catch (error) {
      logger.error('Failed to process Element component', error as Error, { componentName });
      return null;
    }
  }

  /**
   * Search components in Element library
   */
  async searchComponents(query: string): Promise<ComponentMetadata[]> {
    try {
      // Search in GitHub
      const files = await this.githubClient.searchComponents(query);
      
      const components: ComponentMetadata[] = files.map(file => ({
        name: file.name.replace(/\.(tsx|ts)$/, ''),
        library: 'element' as const,
        description: `Element Fusion component from ${file.path}`,
        source: 'github' as const,
      }));

      return components;
    } catch (error) {
      logger.error('Failed to search Element components', error as Error, { query });
      return [];
    }
  }

  /**
   * Get component props definition
   */
  async getComponentProps(componentName: string) {
    const componentFile = await this.githubClient.findComponent(componentName);
    
    if (!componentFile) {
      return null;
    }

    return astParser.parseComponentProps(componentFile.content, componentName);
  }
}
