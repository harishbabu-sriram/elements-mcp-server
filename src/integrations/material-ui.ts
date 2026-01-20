/**
 * Material UI component fallback integration
 */

import { ComponentCode, ComponentMetadata, GetComponentInput } from '../types/index.js';
import { logger } from '../utils/logger.js';
import { formatter } from '../utils/formatter.js';

export class MaterialUIIntegration {
  // Common Material UI components with their import paths
  private componentMap: Record<string, string> = {
    Button: '@mui/material/Button',
    TextField: '@mui/material/TextField',
    Card: '@mui/material/Card',
    CardContent: '@mui/material/CardContent',
    CardActions: '@mui/material/CardActions',
    Dialog: '@mui/material/Dialog',
    DialogTitle: '@mui/material/DialogTitle',
    DialogContent: '@mui/material/DialogContent',
    DialogActions: '@mui/material/DialogActions',
    AppBar: '@mui/material/AppBar',
    Toolbar: '@mui/material/Toolbar',
    Typography: '@mui/material/Typography',
    Box: '@mui/material/Box',
    Container: '@mui/material/Container',
    Grid: '@mui/material/Grid',
    Paper: '@mui/material/Paper',
    IconButton: '@mui/material/IconButton',
    Menu: '@mui/material/Menu',
    MenuItem: '@mui/material/MenuItem',
    Table: '@mui/material/Table',
    TableBody: '@mui/material/TableBody',
    TableCell: '@mui/material/TableCell',
    TableHead: '@mui/material/TableHead',
    TableRow: '@mui/material/TableRow',
    Chip: '@mui/material/Chip',
    Avatar: '@mui/material/Avatar',
    Badge: '@mui/material/Badge',
    Alert: '@mui/material/Alert',
    Snackbar: '@mui/material/Snackbar',
  };

  /**
   * Get Material UI component code
   */
  async getComponent(input: GetComponentInput): Promise<ComponentCode | null> {
    const { componentName, variant, includeImports = true, includeStyles = true } = input;

    if (!this.componentMap[componentName]) {
      logger.debug('Material UI component not found', { componentName });
      return null;
    }

    try {
      const imports = this.generateImports(componentName);
      const code = this.generateComponentCode(componentName, variant);
      const examples = this.generateExamples(componentName, variant);

      const fullCode = await formatter.buildCompleteComponent(
        code,
        imports,
        includeImports,
        includeStyles
      );

      const metadata: ComponentMetadata = {
        name: componentName,
        library: 'mui',
        variant,
        description: `Material UI ${componentName} component`,
        source: 'npm',
      };

      return {
        code: fullCode,
        imports,
        metadata,
        examples,
      };
    } catch (error) {
      logger.error('Failed to generate Material UI component', error as Error, { componentName });
      return null;
    }
  }

  /**
   * Generate imports for Material UI component
   */
  private generateImports(componentName: string): string[] {
    const imports: string[] = [
      `import ${componentName} from '${this.componentMap[componentName]}';`,
    ];

    // Add React import
    imports.unshift(`import React from 'react';`);

    return imports;
  }

  /**
   * Generate basic component code
   */
  private generateComponentCode(componentName: string, variant?: string): string {
    const variantProp = variant ? ` variant="${variant}"` : '';
    
    // Generate basic example based on component type
    switch (componentName) {
      case 'Button':
        return `
export default function Example() {
  return (
    <${componentName}${variantProp}>
      Click Me
    </${componentName}>
  );
}`;

      case 'TextField':
        return `
export default function Example() {
  return (
    <${componentName}${variantProp}
      label="Label"
      placeholder="Enter text"
    />
  );
}`;

      case 'Card':
        return `
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';

export default function Example() {
  return (
    <${componentName}${variantProp}>
      <CardContent>
        <Typography variant="h5">Card Title</Typography>
        <Typography variant="body2">Card content goes here</Typography>
      </CardContent>
    </${componentName}>
  );
}`;

      case 'Dialog':
        return `
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';

export default function Example() {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open Dialog</Button>
      <${componentName} open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Dialog Title</DialogTitle>
        <DialogContent>
          Dialog content goes here
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </${componentName}>
    </>
  );
}`;

      default:
        return `
export default function Example() {
  return (
    <${componentName}${variantProp}>
      Content
    </${componentName}>
  );
}`;
    }
  }

  /**
   * Generate usage examples
   */
  private generateExamples(componentName: string, variant?: string): string[] {
    const examples: string[] = [];

    switch (componentName) {
      case 'Button':
        examples.push(`<Button variant="contained" color="primary">Primary</Button>`);
        examples.push(`<Button variant="outlined">Outlined</Button>`);
        examples.push(`<Button variant="text">Text</Button>`);
        break;

      case 'TextField':
        examples.push(`<TextField label="Email" type="email" />`);
        examples.push(`<TextField label="Password" type="password" />`);
        examples.push(`<TextField label="Multiline" multiline rows={4} />`);
        break;

      case 'Alert':
        examples.push(`<Alert severity="success">Success message</Alert>`);
        examples.push(`<Alert severity="error">Error message</Alert>`);
        examples.push(`<Alert severity="warning">Warning message</Alert>`);
        break;

      default:
        examples.push(formatter.generateExample(componentName));
    }

    return examples;
  }

  /**
   * Search Material UI components
   */
  async searchComponents(query: string): Promise<ComponentMetadata[]> {
    const results: ComponentMetadata[] = [];
    const lowerQuery = query.toLowerCase();

    for (const [name, importPath] of Object.entries(this.componentMap)) {
      if (name.toLowerCase().includes(lowerQuery)) {
        results.push({
          name,
          library: 'mui',
          description: `Material UI ${name} component`,
          source: 'npm',
        });
      }
    }

    return results;
  }

  /**
   * Get available components
   */
  getAvailableComponents(): string[] {
    return Object.keys(this.componentMap);
  }
}
