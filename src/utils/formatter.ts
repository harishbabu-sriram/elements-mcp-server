/**
 * Code formatting utility using Prettier
 */

import prettier from 'prettier';
import { logger } from './logger.js';

export class CodeFormatter {
  private prettierOptions: prettier.Options = {
    parser: 'typescript',
    semi: true,
    singleQuote: true,
    trailingComma: 'es5',
    tabWidth: 2,
    printWidth: 100,
  };

  /**
   * Format TypeScript/React code using Prettier
   */
  async formatCode(code: string): Promise<string> {
    try {
      return await prettier.format(code, this.prettierOptions);
    } catch (error) {
      logger.error('Failed to format code', error as Error);
      return code; // Return original code if formatting fails
    }
  }

  /**
   * Generate import statements for a component
   */
  generateImports(componentName: string, library: 'element' | 'mui'): string[] {
    const imports: string[] = [];

    if (library === 'element') {
      imports.push(`import { ${componentName} } from '@bayer-int/element-fusion';`);
    } else {
      imports.push(`import { ${componentName} } from '@mui/material';`);
      imports.push(`import { styled } from '@mui/material/styles';`);
    }

    return imports;
  }

  /**
   * Generate a basic usage example for a component
   */
  generateExample(componentName: string, props?: any): string {
    const propsStr = props ? ` ${Object.keys(props).map(key => `${key}={${JSON.stringify(props[key])}}`).join(' ')}` : '';
    return `<${componentName}${propsStr}>\n  Content\n</${componentName}>`;
  }

  /**
   * Combine imports and code into a complete file
   */
  async buildCompleteComponent(
    componentCode: string,
    imports: string[],
    includeImports: boolean = true,
    includeStyles: boolean = true
  ): Promise<string> {
    let fullCode = '';

    if (includeImports) {
      fullCode += imports.join('\n') + '\n\n';
    }

    fullCode += componentCode;

    return this.formatCode(fullCode);
  }
}

export const formatter = new CodeFormatter();
