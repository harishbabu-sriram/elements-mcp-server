/**
 * GitHub API client for accessing Element library repository
 */

import { Octokit } from '@octokit/rest';
import { logger } from '../utils/logger.js';
import { GitHubFile } from '../types/index.js';

export class GitHubClient {
  private octokit: Octokit;
  private owner: string;
  private repo: string;
  private branch: string;

  constructor(token: string, owner: string, repo: string, branch: string = 'main') {
    this.octokit = new Octokit({ auth: token });
    this.owner = owner;
    this.repo = repo;
    this.branch = branch;
  }

  /**
   * Get a file from the repository
   */
  async getFile(path: string): Promise<GitHubFile | null> {
    try {
      const response = await this.octokit.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path,
        ref: this.branch,
      });

      if ('content' in response.data && response.data.type === 'file') {
        const content = Buffer.from(response.data.content, 'base64').toString('utf-8');
        
        return {
          name: response.data.name,
          path: response.data.path,
          content,
          sha: response.data.sha,
        };
      }

      return null;
    } catch (error: any) {
      if (error.status === 404) {
        logger.debug('File not found in GitHub', { path });
        return null;
      }
      logger.error('Failed to get file from GitHub', error, { 
        path,
        status: error.status,
        message: error.message,
        repo: `${this.owner}/${this.repo}`
      });
      return null;
    }
  }

  /**
   * Search for component files in the repository
   */
  async searchComponents(query: string, extension: string = '.tsx'): Promise<GitHubFile[]> {
    try {
      const searchQuery = `${query} extension:${extension} repo:${this.owner}/${this.repo}`;
      const response = await this.octokit.search.code({
        q: searchQuery,
      });

      const files: GitHubFile[] = [];
      for (const item of response.data.items) {
        const file = await this.getFile(item.path);
        if (file) {
          files.push(file);
        }
      }

      return files;
    } catch (error) {
      logger.error('Failed to search components in GitHub', error as Error, { query });
      return [];
    }
  }

  /**
   * Get directory contents
   */
  async getDirectoryContents(path: string): Promise<string[]> {
    try {
      const response = await this.octokit.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path,
        ref: this.branch,
      });

      if (Array.isArray(response.data)) {
        return response.data.map(item => item.name);
      }

      return [];
    } catch (error) {
      logger.error('Failed to get directory contents from GitHub', error as Error, { path });
      return [];
    }
  }

  /**
   * Find component file by name (looks in common directories)
   */
  async findComponent(componentName: string): Promise<GitHubFile | null> {
    const commonPaths = [
      `element-react/src/components/${componentName}`,
      `element-shared/src/components/${componentName}`,
      `src/components/${componentName}`,
      `components/${componentName}`,
    ];

    const extensions = ['/index.js', '/index.tsx', '/index.ts', '.tsx', '.ts', '.js'];

    logger.info('Searching for component in GitHub', { 
      componentName, 
      repo: `${this.owner}/${this.repo}`,
      branch: this.branch 
    });

    for (const basePath of commonPaths) {
      for (const ext of extensions) {
        const fullPath = `${basePath}${ext}`;
        logger.debug('Trying path', { path: fullPath });
        const file = await this.getFile(fullPath);
        if (file) {
          logger.info('Component found in GitHub', { path: fullPath });
          return file;
        }
      }
    }

    logger.warn('Component not found in GitHub - tried all common paths', { 
      componentName,
      attemptedPaths: commonPaths.flatMap(p => extensions.map(e => `${p}${e}`))
    });
    return null;
  }
}
