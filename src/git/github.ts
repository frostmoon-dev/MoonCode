/**
 * Lightweight GitHub REST API client for browsing repositories in the browser.
 * api.github.com supports CORS for both unauthenticated (public) and Bearer-token
 * requests, so no proxy is needed.
 */

export interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatarUrl: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  private: boolean;
  language: string | null;
  updatedAt: number;
  defaultBranch: string;
}

export type RepoVisibilityFilter = 'all' | 'public' | 'private';

interface RawUser {
  id: number;
  login: string;
  name?: string | null;
  email?: string | null;
  avatar_url?: string;
}

interface RawRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description?: string | null;
  private: boolean;
  language?: string | null;
  pushed_at?: string | null;
  updated_at?: string | null;
  default_branch?: string;
}

const API = 'https://api.github.com';

/** Cleans a username someone might paste as "@user", "github.com/user", or "https://github.com/user". */
export function normalizeGitHubUsername(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^https?:\/\/(?:www\.)?github\.com\//i, '');
  s = s.replace(/^github\.com\//i, '');
  s = s.replace(/^@/, '');
  s = s.split('/')[0] ?? '';
  return s.trim();
}

export function suggestAuthorEmail(user: Pick<GitHubUser, 'id' | 'login' | 'email'>): string {
  return user.email?.trim() || `${user.id}+${user.login}@users.noreply.github.com`;
}

export function filterGitHubRepos(repos: GitHubRepo[], query: string, visibility: RepoVisibilityFilter = 'all'): GitHubRepo[] {
  const q = query.trim().toLowerCase();
  return repos.filter((r) => {
    if (visibility === 'private' && !r.private) return false;
    if (visibility === 'public' && r.private) return false;
    if (!q) return true;
    return (
      r.fullName.toLowerCase().includes(q) ||
      (r.description?.toLowerCase().includes(q) ?? false) ||
      (r.language?.toLowerCase().includes(q) ?? false)
    );
  });
}

function mapUser(u: RawUser): GitHubUser {
  return {
    id: u.id,
    login: u.login,
    name: u.name ?? null,
    email: u.email ?? null,
    avatarUrl: u.avatar_url ?? '',
  };
}

function mapRepo(r: RawRepo): GitHubRepo {
  const ts = Date.parse(r.pushed_at ?? r.updated_at ?? '');
  return {
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    url: r.html_url.replace(/\/+$/, ''),
    description: r.description ?? null,
    private: !!r.private,
    language: r.language ?? null,
    updatedAt: Number.isFinite(ts) ? ts : Date.now(),
    defaultBranch: r.default_branch ?? 'main',
  };
}

async function ghJson<T>(path: string, token?: string, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers, signal });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw err;
    throw new Error('Could not reach GitHub. Check your internet connection and try again.');
  }

  if (res.status === 401) {
    throw new Error('GitHub refused that token. Check that it hasn’t expired and has repository access.');
  }
  if (res.status === 403) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      throw new Error(
        token
          ? 'GitHub API rate limit reached for this token. Try again in a few minutes.'
          : 'GitHub public rate limit reached. Sign in with a personal access token for a much higher limit.',
      );
    }
    throw new Error('GitHub denied access. Check that your token has permission to read repositories.');
  }
  if (res.status === 404) {
    throw new Error('GitHub account not found. Check the username and try again.');
  }
  if (!res.ok) {
    throw new Error(`GitHub returned an error (${res.status}). Try again in a moment.`);
  }
  return (await res.json()) as T;
}

/** Fetches the authenticated GitHub user and their accessible public + private repositories. */
export async function fetchGitHubAccount(token: string, signal?: AbortSignal): Promise<{ user: GitHubUser; repos: GitHubRepo[] }> {
  const clean = token.trim();
  if (!clean) throw new Error('Paste a GitHub personal access token.');
  const [rawUser, rawRepos] = await Promise.all([
    ghJson<RawUser>('/user', clean, signal),
    ghJson<RawRepo[]>('/user/repos?sort=pushed&direction=desc&per_page=100&affiliation=owner,collaborator,organization_member', clean, signal),
  ]);
  return { user: mapUser(rawUser), repos: rawRepos.map(mapRepo) };
}

/** Fetches public repositories for a GitHub username without requiring a token. */
export async function fetchPublicGitHubRepos(username: string, signal?: AbortSignal): Promise<{ user: GitHubUser; repos: GitHubRepo[] }> {
  const login = normalizeGitHubUsername(username);
  if (!login) throw new Error('Enter a GitHub username.');
  const enc = encodeURIComponent(login);
  const [rawUser, rawRepos] = await Promise.all([
    ghJson<RawUser>(`/users/${enc}`, undefined, signal),
    ghJson<RawRepo[]>(`/users/${enc}/repos?sort=pushed&direction=desc&per_page=100&type=all`, undefined, signal),
  ]);
  return { user: mapUser(rawUser), repos: rawRepos.map(mapRepo) };
}
