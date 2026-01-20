/**
 * NPM/Artifactory client for accessing Element library package
 */

import axios, { AxiosInstance } from 'axios';
import { logger } from '../utils/logger.js';
import { NPMPackageInfo } from '../types/index.js';

export class NPMClient {
  private client: AxiosInstance;
  private registry: string;

  constructor(registry: string, token: string) {
    this.registry = registry.replace(/\/$/, ''); // Remove trailing slash
    this.client = axios.create({
      baseURL: this.registry,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
      },
      timeout: 10000,
    });
  }

  /**
   * Get package metadata
   */
  async getPackageInfo(packageName: string): Promise<NPMPackageInfo | null> {
    try {
      const response = await this.client.get(`/${packageName}`);
      const data = response.data;

      const latestVersion = data['dist-tags']?.latest;
      const versionData = data.versions?.[latestVersion];

      if (!versionData) {
        return null;
      }

      return {
        name: data.name,
        version: latestVersion,
        description: versionData.description,
        exports: versionData.exports,
      };
    } catch (error: any) {
      if (error.response?.status === 404) {
        logger.debug('Package not found in registry', { packageName });
        return null;
      }
      logger.error('Failed to get package info', error, { packageName });
      return null;
    }
  }

  /**
   * Get specific file from a package tarball
   */
  async getPackageFile(packageName: string, version: string, filePath: string): Promise<string | null> {
    try {
      // Get package metadata to find tarball URL
      const response = await this.client.get(`/${packageName}/${version}`);
      const tarballUrl = response.data.dist?.tarball;

      if (!tarballUrl) {
        return null;
      }

      // Note: Extracting files from tarball requires additional implementation
      // For now, this is a placeholder that would need tar extraction logic
      logger.warn('Tarball extraction not implemented', { packageName, version, filePath });
      return null;
    } catch (error) {
      logger.error('Failed to get package file', error as Error, { packageName, version, filePath });
      return null;
    }
  }

  /**
   * Search packages in the registry
   */
  async searchPackages(query: string): Promise<NPMPackageInfo[]> {
    try {
      const response = await this.client.get('/-/v1/search', {
        params: {
          text: query,
          size: 20,
        },
      });

      return response.data.objects.map((obj: any) => ({
        name: obj.package.name,
        version: obj.package.version,
        description: obj.package.description,
      }));
    } catch (error) {
      logger.error('Failed to search packages', error as Error, { query });
      return [];
    }
  }
}
