/**
 * Open VSX Registry API client (https://open-vsx.org/api).
 * CORS-enabled for searching, reading metadata, and downloading VSIX packages
 * directly from the browser.
 */

export interface MarketplaceExtension {
  /** Unique `namespace.name` identifier. */
  id: string;
  namespace: string;
  name: string;
  displayName: string;
  description: string;
  version: string;
  downloadCount: number;
  averageRating: number | null;
  iconUrl: string | null;
  downloadUrl: string | null;
  manifestUrl: string | null;
  targetPlatform: string | null;
  /** True when the download targets a native desktop OS binary (no browser build). */
  isDesktopOnly: boolean;
  url: string;
  categories: string[];
  timestamp: string;
}

export type MarketplaceCategory = '' | 'Themes' | 'Snippets' | 'Programming Languages' | 'Formatters';

interface RawSearchItem {
  namespace: string;
  name: string;
  displayName?: string;
  description?: string;
  version?: string;
  downloadCount?: number;
  averageRating?: number;
  categories?: string[];
  timestamp?: string;
  targetPlatform?: string | null;
  url?: string;
  files?: {
    download?: string;
    icon?: string;
    manifest?: string;
  };
}

interface RawSearchResponse {
  extensions?: RawSearchItem[];
  totalSize?: number;
}

const API = 'https://open-vsx.org/api';
const MAX_VSIX_BYTES = 15 * 1024 * 1024;

/** Detects OS-specific native VSIX targets (e.g. alpine-arm64, linux-x64, win32-x64) that cannot run in a browser. */
export function detectNativeTarget(targetPlatform?: string | null, downloadUrl?: string | null): string | null {
  const normalized = targetPlatform?.trim().toLowerCase();
  if (normalized && normalized !== 'universal' && normalized !== 'web') return normalized;
  if (downloadUrl) {
    const match = /@([a-z0-9-]+)\.vsix(?:$|\?)/i.exec(downloadUrl);
    if (match) {
      const target = match[1].toLowerCase();
      if (target !== 'universal' && target !== 'web') return target;
    }
  }
  return null;
}

function mapExtension(r: RawSearchItem): MarketplaceExtension {
  const id = `${r.namespace}.${r.name}`;
  const downloadUrl = r.files?.download ?? null;
  const nativeTarget = detectNativeTarget(r.targetPlatform, downloadUrl);
  return {
    id,
    namespace: r.namespace,
    name: r.name,
    displayName: r.displayName?.trim() || r.name,
    description: r.description?.trim() || '',
    version: r.version ?? '0.0.0',
    downloadCount: r.downloadCount ?? 0,
    averageRating: typeof r.averageRating === 'number' ? r.averageRating : null,
    iconUrl: r.files?.icon ?? null,
    downloadUrl,
    manifestUrl: r.files?.manifest ?? null,
    targetPlatform: nativeTarget ?? r.targetPlatform ?? null,
    isDesktopOnly: nativeTarget !== null,
    url: `https://open-vsx.org/extension/${encodeURIComponent(r.namespace)}/${encodeURIComponent(r.name)}`,
    categories: Array.isArray(r.categories) ? r.categories : [],
    timestamp: r.timestamp ?? '',
  };
}

export function formatDownloads(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

/** Searches Open VSX for extensions by query and/or category. */
export async function searchOpenVsx(
  opts: {
    query?: string;
    category?: MarketplaceCategory;
    size?: number;
    offset?: number;
    sortBy?: 'relevance' | 'downloadCount' | 'averageRating' | 'timestamp';
  },
  signal?: AbortSignal,
): Promise<{ extensions: MarketplaceExtension[]; totalSize: number }> {
  const params = new URLSearchParams();
  if (opts.query?.trim()) params.set('query', opts.query.trim());
  if (opts.category) params.set('category', opts.category);
  params.set('size', String(opts.size ?? 24));
  params.set('offset', String(opts.offset ?? 0));
  params.set('sortBy', opts.sortBy ?? (opts.query?.trim() ? 'relevance' : 'downloadCount'));
  params.set('sortOrder', 'desc');

  let res: Response;
  try {
    res = await fetch(`${API}/-/search?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw err;
    throw new Error('Could not reach Open VSX. Check your internet connection and try again.');
  }
  if (!res.ok) throw new Error(`Open VSX returned an error (${res.status}).`);
  const data = (await res.json()) as RawSearchResponse;
  return {
    extensions: (data.extensions ?? []).map(mapExtension),
    totalSize: data.totalSize ?? 0,
  };
}

/** Fetches full metadata (including manifest and direct .vsix URLs) for an extension. */
export async function getOpenVsxExtension(namespace: string, name: string, signal?: AbortSignal): Promise<MarketplaceExtension> {
  const url = `${API}/${encodeURIComponent(namespace)}/${encodeURIComponent(name)}`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw err;
    throw new Error('Could not reach Open VSX.');
  }
  if (!res.ok) throw new Error(`Extension ${namespace}.${name} could not be fetched (${res.status}).`);
  return mapExtension((await res.json()) as RawSearchItem);
}

/** Fetches an extension's package.json directly from Open VSX before downloading a potentially huge VSIX. */
export async function fetchExtensionManifest(manifestUrl: string, signal?: AbortSignal): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(manifestUrl, { headers: { Accept: 'application/json' }, signal });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Downloads a .vsix binary from Open VSX with a size guard so huge desktop binaries never stall the browser. */
export async function downloadVsix(downloadUrl: string, signal?: AbortSignal, maxBytes = MAX_VSIX_BYTES): Promise<Uint8Array> {
  let res: Response;
  try {
    res = await fetch(downloadUrl, { signal });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw err;
    throw new Error('Could not download the extension package.');
  }
  if (!res.ok) throw new Error(`Extension download failed (${res.status}).`);
  const contentLength = Number(res.headers.get('content-length') ?? 0);
  if (contentLength > maxBytes) {
    const mb = Math.round(contentLength / (1024 * 1024));
    throw new Error(`This package is ${mb} MB (likely a desktop native binary) and is too large to unpack in the browser.`);
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > maxBytes) {
    const mb = Math.round(buf.byteLength / (1024 * 1024));
    throw new Error(`This package is ${mb} MB and is too large to unpack in the browser.`);
  }
  return new Uint8Array(buf);
}
