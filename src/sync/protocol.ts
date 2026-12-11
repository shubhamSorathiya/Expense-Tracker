/**
 * Wire format between the app and the Google Apps Script bridge.
 *
 * Deliberately boring: flat JSON, integers for money, epoch milliseconds for
 * time. The Sheet also carries human-readable columns (a formatted date, a
 * signed rupee amount, the collection's name) but those are written FOR the
 * reader and never read back — the authoritative columns are these.
 */

export const PROTOCOL_VERSION = 1;

export type SyncEntity = 'record' | 'collection';

export interface WireRecord {
  id: string;
  collection_id: string;
  type: 'in' | 'out';
  amount_minor: number;
  description: string;
  occurred_at: number;
  created_at: number;
  updated_at: number;
}

export interface WireCollection {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: 'prebuilt' | 'owned';
  sort_order: number;
  created_at: number;
  updated_at: number;
}

export interface WireDeletion {
  entity: SyncEntity;
  entity_id: string;
  deleted_at: number;
}

export interface PushRequest {
  v: number;
  secret: string;
  op: 'push';
  records: WireRecord[];
  collections: WireCollection[];
  deletions: WireDeletion[];
}

export interface PullRequest {
  v: number;
  secret: string;
  op: 'pull';
  since: number;
}

export interface PingRequest {
  v: number;
  secret: string;
  op: 'ping';
}

export type SyncRequest = PushRequest | PullRequest | PingRequest;

export interface PingResult {
  ok: true;
  op: 'ping';
  server_time: number;
  sheet_name: string;
  counts: { records: number; collections: number };
}

export interface PushResult {
  ok: true;
  op: 'push';
  server_time: number;
  written: { records: number; collections: number; deletions: number };
}

export interface PullResult {
  ok: true;
  op: 'pull';
  server_time: number;
  records: WireRecord[];
  collections: WireCollection[];
  deletions: WireDeletion[];
}

export interface ErrorResult {
  ok: false;
  error: string;
  code?: string;
}

export type SyncResponse = PingResult | PushResult | PullResult | ErrorResult;

export const SYNC_KEYS = {
  endpoint: 'sync.endpoint',
  secret: 'sync.secret',
  pushCursor: 'sync.pushCursor',
  pullCursor: 'sync.pullCursor',
  lastSyncAt: 'sync.lastSyncAt',
  lastError: 'sync.lastError',
  enabled: 'sync.enabled',
} as const;

/** The shape an Apps Script web app URL takes, used to hint at paste mistakes. */
export function looksLikeAppsScriptUrl(url: string): boolean {
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(url.trim());
}

/**
 * Accept anything that could plausibly be an endpoint.
 *
 * The URL is never stored until a live ping succeeds, so this only needs to
 * catch obvious nonsense — being strict here would block a self-hosted
 * endpoint that speaks the same protocol for no benefit.
 */
export function isUsableEndpoint(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}
