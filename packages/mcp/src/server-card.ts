import { TRIMSTATS_MCP_PROMPTS, type McpPromptDefinition } from './prompts.js';
import {
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_INFO,
  MCP_SERVER_INSTRUCTIONS,
  MCP_SUPPORTED_VERSIONS,
} from './protocol.js';
import {
  TRIMSTATS_MCP_RESOURCE_TEMPLATES,
  TRIMSTATS_MCP_RESOURCES,
  type McpResourceDefinition,
  type McpResourceTemplateDefinition,
} from './resources.js';
import {
  TRIMSTATS_MCP_TOOLS,
  TRIMSTATS_MCP_WRITE_TOOLS,
  type McpToolDefinition,
} from './tools.js';

export interface McpServerCardOptions {
  collectorUrl?: string;
  siteUrl?: string;
}

export interface McpServerCard {
  $schema: string;
  version: string;
  protocolVersion: string;
  supportedProtocolVersions: string[];
  serverInfo: {
    name: string;
    title: string;
    version: string;
  };
  description: string;
  instructions: string;
  documentationUrl: string;
  openapiUrl: string;
  llmsTxtUrl: string;
  llmsFullTxtUrl: string;
  aiCatalogUrl: string;
  transport: {
    type: 'streamable-http';
    endpoint: string;
    stateless: true;
  };
  transports: Array<
    | {
        type: 'streamable-http';
        endpoint: string;
        stateless: true;
      }
    | {
        type: 'stdio';
        command: string;
        args: string[];
        package: string;
        env: Record<string, string>;
        optionalEnv: Record<string, string>;
        optionalFlags: string[];
      }
  >;
  authentication: {
    required: true;
    schemes: Array<
      | {
          type: 'oauth2';
          grantTypes: ['authorization_code', 'refresh_token'];
          pkceRequired: true;
          dynamicClientRegistration: true;
          protectedResourceMetadataUrl: string;
          protectedResourceMetadataUrls: string[];
          authorizationServerMetadataUrl: string;
          scopes: ['mcp:read', 'mcp:write'];
          docsUrl: string;
        }
      | {
          type: 'http';
          scheme: 'bearer';
          header: 'Authorization';
          keyPrefix: 'ts_live_';
          scopes: ['read', 'read_write'];
          docsUrl: string;
        }
    >;
  };
  capabilities: {
    tools: {
      listChanged: false;
    };
    prompts: {
      listChanged: false;
    };
    resources: {
      subscribe: false;
      listChanged: false;
    };
  };
  tools: readonly McpToolDefinition[];
  writeTools: readonly McpToolDefinition[];
  prompts: readonly McpPromptDefinition[];
  resources: readonly McpResourceDefinition[];
  resourceTemplates: readonly McpResourceTemplateDefinition[];
}

/**
 * Builds the `/.well-known/mcp/server-card.json` discovery document directly from
 * the live `@trimstats/mcp` protocol metadata, tools, prompts, and resources so
 * registries and AI agents can discover TrimStats without out-of-band configuration.
 */
export function buildMcpServerCard(options: McpServerCardOptions = {}): McpServerCard {
  const collectorUrl = (
    options.collectorUrl?.trim() || 'https://collect.trimstats.com'
  ).replace(/\/+$/, '');
  const siteUrl = (
    options.siteUrl?.trim() || 'https://www.trimstats.com'
  ).replace(/\/+$/, '');

  const endpoint = `${collectorUrl}/mcp`;
  const docsUrl = `${siteUrl}/docs/mcp-server`;

  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/server-card/v1.json',
    version: '1.0',
    protocolVersion: MCP_PROTOCOL_VERSION,
    supportedProtocolVersions: [...MCP_SUPPORTED_VERSIONS],
    serverInfo: {
      name: MCP_SERVER_INFO.name,
      title: 'TrimStats Web Analytics MCP',
      version: MCP_SERVER_INFO.version,
    },
    description:
      `Official TrimStats Model Context Protocol server exposing ${TRIMSTATS_MCP_TOOLS.length} read-only analytics tools by default (plus ${TRIMSTATS_MCP_WRITE_TOOLS.length} optional write tools for annotations, closed-loop fixes, uptime monitors, alerts, goals, funnels, segments, error triage, and site/status-page settings gated on read_write API keys or OAuth 2.1 mcp:write tokens), ${TRIMSTATS_MCP_PROMPTS.length} audit and fix prompts, and trimstats:// site configuration resources.`,
    instructions: MCP_SERVER_INSTRUCTIONS,
    documentationUrl: docsUrl,
    openapiUrl: `${collectorUrl}/v1/openapi.json`,
    llmsTxtUrl: `${siteUrl}/llms.txt`,
    llmsFullTxtUrl: `${siteUrl}/llms-full.txt`,
    aiCatalogUrl: `${siteUrl}/.well-known/ai-catalog.json`,
    transport: {
      type: 'streamable-http',
      endpoint,
      stateless: true,
    },
    transports: [
      {
        type: 'streamable-http',
        endpoint,
        stateless: true,
      },
      {
        type: 'stdio',
        command: 'npx',
        args: ['-y', '@trimstats/mcp'],
        package: '@trimstats/mcp',
        env: {
          TRIMSTATS_API_KEY: 'ts_live_your_api_key',
        },
        optionalEnv: {
          TRIMSTATS_API_URL: collectorUrl,
          TRIMSTATS_MCP_ENABLE_WRITES: '1 | true',
        },
        optionalFlags: ['--enable-writes'],
      },
    ],
    authentication: {
      required: true,
      schemes: [
        {
          type: 'oauth2',
          grantTypes: ['authorization_code', 'refresh_token'],
          pkceRequired: true,
          dynamicClientRegistration: true,
          protectedResourceMetadataUrl: `${collectorUrl}/.well-known/oauth-protected-resource`,
          protectedResourceMetadataUrls: [
            `${collectorUrl}/.well-known/oauth-protected-resource`,
            `${collectorUrl}/.well-known/oauth-protected-resource/mcp`,
          ],
          authorizationServerMetadataUrl: `${siteUrl}/.well-known/oauth-authorization-server`,
          scopes: ['mcp:read', 'mcp:write'],
          docsUrl,
        },
        {
          type: 'http',
          scheme: 'bearer',
          header: 'Authorization',
          keyPrefix: 'ts_live_',
          scopes: ['read', 'read_write'],
          docsUrl,
        },
      ],
    },
    capabilities: {
      tools: {
        listChanged: false,
      },
      prompts: {
        listChanged: false,
      },
      resources: {
        subscribe: false,
        listChanged: false,
      },
    },
    tools: TRIMSTATS_MCP_TOOLS,
    writeTools: TRIMSTATS_MCP_WRITE_TOOLS,
    prompts: TRIMSTATS_MCP_PROMPTS,
    resources: TRIMSTATS_MCP_RESOURCES,
    resourceTemplates: TRIMSTATS_MCP_RESOURCE_TEMPLATES,
  };
}
