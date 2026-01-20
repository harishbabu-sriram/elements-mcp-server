/**
 * Core type definitions for the MCP server
 */

// MCP Protocol Types
export interface JSONRPCRequest {
  jsonrpc: '2.0';
  id?: string | number;
  method: string;
  params?: any;
}

export interface JSONRPCResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: any;
  error?: JSONRPCError;
}

export interface JSONRPCError {
  code: number;
  message: string;
  data?: any;
}

// MCP-specific error codes
export enum MCPErrorCode {
  ParseError = -32700,
  InvalidRequest = -32600,
  MethodNotFound = -32601,
  InvalidParams = -32602,
  InternalError = -32603,
  SessionNotFound = -32001,
  Unauthorized = -32002,
  RateLimitExceeded = -32003,
}

// Session Management
export interface Session {
  id: string;
  createdAt: number;
  lastActivity: number;
  metadata?: Record<string, any>;
}

export interface SSEConnection {
  sessionId: string;
  response: any; // FastifyReply
  lastEventId?: string;
  createdAt: number;
}

export interface StoredMessage {
  id: string;
  sessionId: string;
  data: any;
  timestamp: number;
}

// Component Types
export interface ComponentMetadata {
  name: string;
  library: 'element' | 'mui';
  variant?: string;
  description?: string;
  category?: string;
  props?: ComponentProp[];
  source: 'cache' | 'artifactory' | 'github' | 'npm';
}

export interface ComponentProp {
  name: string;
  type: string;
  required: boolean;
  description?: string;
  defaultValue?: any;
}

export interface ComponentCode {
  code: string;
  imports: string[];
  metadata: ComponentMetadata;
  examples?: string[];
}

// Tool Input Schemas
export interface GetComponentInput {
  componentName: string;
  variant?: string;
  includeImports?: boolean;
  includeStyles?: boolean;
}

export interface SearchComponentsInput {
  query: string;
  category?: string;
  library?: 'element' | 'mui' | 'all';
}

export interface GetComponentPropsInput {
  componentName: string;
  library: 'element' | 'mui';
}

// Integration Types
export interface GitHubFile {
  name: string;
  path: string;
  content: string;
  sha: string;
}

export interface NPMPackageInfo {
  name: string;
  version: string;
  description?: string;
  exports?: Record<string, string>;
}

// Configuration
export interface ServerConfig {
  port: number;
  host: string;
  nodeEnv: string;
  redis: {
    url: string;
    ttl: number;
  };
  github: {
    token: string;
    repoOwner: string;
    repoName: string;
    branch: string;
  };
  npm: {
    registry: string;
    token: string;
  };
  security: {
    apiKey: string;
    allowedOrigins: string[];
  };
  logging: {
    level: string;
  };
  mcp: {
    protocolVersion: string;
  };
}
