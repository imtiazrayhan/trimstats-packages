export interface McpResourceDefinition {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface McpResourceTemplateDefinition {
  uriTemplate: string;
  name: string;
  description: string;
  mimeType: string;
}

export type ParsedTrimStatsResourceUri =
  | { kind: 'sites' }
  | { kind: 'site_config'; siteId: string }
  | { kind: 'site_goals'; siteId: string }
  | { kind: 'site_segments'; siteId: string }
  | { kind: 'site_funnels'; siteId: string }
  | { kind: 'site_alerts'; siteId: string };

const SITE_RESOURCE_RE =
  /^trimstats:\/\/sites\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(config|goals|segments|funnels|alerts)$/i;

export const TRIMSTATS_MCP_RESOURCES: readonly McpResourceDefinition[] = [
  {
    uri: 'trimstats://sites',
    name: 'Accessible Sites',
    description: 'JSON list of TrimStats websites accessible to the authenticated API key.',
    mimeType: 'application/json',
  },
];

export const TRIMSTATS_MCP_RESOURCE_TEMPLATES: readonly McpResourceTemplateDefinition[] = [
  {
    uriTemplate: 'trimstats://sites/{siteId}/config',
    name: 'Site Analytics Configuration Snapshot',
    description:
      'Combined snapshot of tracker verification status, conversion goals, saved funnels, saved segments, and anomaly alert rules for a site.',
    mimeType: 'application/json',
  },
  {
    uriTemplate: 'trimstats://sites/{siteId}/goals',
    name: 'Site Conversion Goals',
    description: 'Configured pageview and custom-event conversion goals for a site.',
    mimeType: 'application/json',
  },
  {
    uriTemplate: 'trimstats://sites/{siteId}/segments',
    name: 'Site Saved Segments',
    description: 'Saved reusable filter segments configured for a site.',
    mimeType: 'application/json',
  },
  {
    uriTemplate: 'trimstats://sites/{siteId}/funnels',
    name: 'Site Saved Funnels',
    description: 'Saved multi-step conversion funnel definitions for a site.',
    mimeType: 'application/json',
  },
  {
    uriTemplate: 'trimstats://sites/{siteId}/alerts',
    name: 'Site Anomaly Alert Rules',
    description: 'Configured anomaly alert rules (safe public fields only; webhook secrets omitted).',
    mimeType: 'application/json',
  },
];

export function parseTrimStatsResourceUri(uri: unknown): ParsedTrimStatsResourceUri | null {
  if (typeof uri !== 'string') return null;
  const trimmed = uri.trim();
  if (trimmed === 'trimstats://sites') {
    return { kind: 'sites' };
  }

  const match = trimmed.match(SITE_RESOURCE_RE);
  if (!match?.[1] || !match[2]) return null;

  const siteId = match[1];
  switch (match[2].toLowerCase()) {
    case 'config':
      return { kind: 'site_config', siteId };
    case 'goals':
      return { kind: 'site_goals', siteId };
    case 'segments':
      return { kind: 'site_segments', siteId };
    case 'funnels':
      return { kind: 'site_funnels', siteId };
    case 'alerts':
      return { kind: 'site_alerts', siteId };
    default:
      return null;
  }
}
