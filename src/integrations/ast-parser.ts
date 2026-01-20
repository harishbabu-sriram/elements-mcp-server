/**
 * TypeScript AST parser for extracting component props and types
 */

import { Project, SourceFile, InterfaceDeclaration, TypeAliasDeclaration, SyntaxKind } from 'ts-morph';
import { ComponentProp } from '../types/index.js';
import { logger } from '../utils/logger.js';

export class ASTParser {
  private project: Project;

  constructor() {
    this.project = new Project({
      compilerOptions: {
        jsx: 1, // React JSX
        target: 99, // ESNext
      },
    });
  }

  /**
   * Parse component props from TypeScript source code
   */
  parseComponentProps(code: string, componentName: string): ComponentProp[] {
    try {
      const sourceFile = this.project.createSourceFile('temp.tsx', code, { overwrite: true });
      const props: ComponentProp[] = [];

      // Look for interface or type alias for props
      const propsInterfaceName = `${componentName}Props`;
      
      // Try to find interface
      const propsInterface = sourceFile.getInterface(propsInterfaceName);
      if (propsInterface) {
        props.push(...this.extractPropsFromInterface(propsInterface));
      } else {
        // Try to find type alias
        const propsType = sourceFile.getTypeAlias(propsInterfaceName);
        if (propsType) {
          props.push(...this.extractPropsFromTypeAlias(propsType));
        }
      }

      // Clean up
      this.project.removeSourceFile(sourceFile);

      return props;
    } catch (error) {
      logger.error('Failed to parse component props', error as Error, { componentName });
      return [];
    }
  }

  /**
   * Extract props from an interface declaration
   */
  private extractPropsFromInterface(interfaceDecl: InterfaceDeclaration): ComponentProp[] {
    const props: ComponentProp[] = [];

    for (const prop of interfaceDecl.getProperties()) {
      const name = prop.getName();
      const type = prop.getType().getText();
      const required = !prop.hasQuestionToken();
      
      // Try to get JSDoc description
      const jsDocs = prop.getJsDocs();
      const description = jsDocs.length > 0 ? jsDocs[0].getDescription().trim() : undefined;

      // Try to get default value from initializer
      const initializer = prop.getInitializer();
      const defaultValue = initializer ? initializer.getText() : undefined;

      props.push({
        name,
        type,
        required,
        description,
        defaultValue,
      });
    }

    return props;
  }

  /**
   * Extract props from a type alias declaration
   */
  private extractPropsFromTypeAlias(typeAlias: TypeAliasDeclaration): ComponentProp[] {
    const props: ComponentProp[] = [];
    const typeNode = typeAlias.getTypeNode();

    if (!typeNode) {
      return props;
    }

    // Check if it's an object type literal
    if (typeNode.getKind() === SyntaxKind.TypeLiteral) {
      const members = typeNode.asKind(SyntaxKind.TypeLiteral)?.getMembers() || [];
      
      for (const member of members) {
        if (member.getKind() === SyntaxKind.PropertySignature) {
          const propSig = member.asKind(SyntaxKind.PropertySignature);
          if (propSig) {
            const name = propSig.getName();
            const type = propSig.getType().getText();
            const required = !propSig.hasQuestionToken();

            props.push({
              name,
              type,
              required,
            });
          }
        }
      }
    }

    return props;
  }

  /**
   * Extract all exported components from a file
   */
  extractExportedComponents(code: string): string[] {
    try {
      const sourceFile = this.project.createSourceFile('temp.tsx', code, { overwrite: true });
      const components: string[] = [];

      // Get all exported declarations
      const exports = sourceFile.getExportedDeclarations();
      
      for (const [name, declarations] of exports) {
        // Check if it's a function component or class component
        for (const decl of declarations) {
          if (
            decl.getKind() === SyntaxKind.FunctionDeclaration ||
            decl.getKind() === SyntaxKind.VariableDeclaration ||
            decl.getKind() === SyntaxKind.ClassDeclaration
          ) {
            components.push(name);
          }
        }
      }

      // Clean up
      this.project.removeSourceFile(sourceFile);

      return components;
    } catch (error) {
      logger.error('Failed to extract exported components', error as Error);
      return [];
    }
  }
}

export const astParser = new ASTParser();
