/**
 * Plain helpers for repository URLs, sign-in details and error wording.
 * No browser or git imports here, so they can be tested on their own.
 */

/** Hosts the relay forwards to (keep in step with server/gitRelay.ts). */
export const GIT_HOSTS = ['github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org', 'gitea.com', 'git.sr.ht'];

export interface ParsedRepo {
  /** https URL that git can fetch. */
  url: string;
  host: string;
  /** Suggested folder name: the last path part without ".git". */
  name: string;
}

/**
 * Accepts what people paste: "owner/repo" (GitHub), "github.com/owner/repo",
 * https URLs (with or without ".git" or a trailing slash), and SSH forms such
 * as "git@github.com:owner/repo.git". Returns an https URL, or an error message.
 */
export function parseRepoUrl(input: string): ParsedRepo | { error: string } {
  let s = input.trim();
  if (!s) return { error: 'Paste the address of a repository.' };

  const ssh = /^(?:ssh:\/\/)?git@([^:/]+)[:/](.+)$/.exec(s);
  if (ssh) s = `https://${ssh[1]}/${ssh[2]}`;
  // GitHub owners have no dots, so "gitlab.com/x" is not mistaken for owner/repo.
  else if (/^[\w-]+\/[\w.-]+\/?$/.test(s)) s = `https://github.com/${s}`;
  else if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;

  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { error: 'That doesn’t look like a repository address.' };
  }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:') return { error: 'Use an https address, like https://github.com/owner/repo.' };
  if (u.username || u.password) return { error: 'Leave the password or token out of the address. MoonCode asks for it separately.' };

  const host = u.hostname.toLowerCase();
  if (!GIT_HOSTS.includes(host)) return { error: `MoonCode can clone from ${GIT_HOSTS.slice(0, 4).join(', ')} and a few more, but not ${host}.` };

  const parts = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  // Drop web-page suffixes people copy from the browser: /tree/main, /blob/…, /-/tree/…
  const cut = parts.findIndex((p, i) => i >= 2 && (p === 'tree' || p === 'blob' || p === '-' || p === 'src' || p === 'commits'));
  const path = cut === -1 ? parts : parts.slice(0, cut);
  if (path.length < 2) return { error: 'Include the owner and the repository, like github.com/owner/repo.' };

  const name = path[path.length - 1].replace(/\.git$/, '');
  if (!name) return { error: 'Include the repository name.' };
  return { url: `https://${host}/${path.join('/')}`, host, name };
}

/** A folder name for a new clone that doesn't clash with existing ones. */
export function uniqueName(name: string, taken: string[]): string {
  const clean = name.replace(/[^\w.-]+/g, '-').replace(/^\.+/, '') || 'repo';
  if (!taken.includes(clean)) return clean;
  for (let i = 2; ; i++) if (!taken.includes(`${clean}-${i}`)) return `${clean}-${i}`;
}

/** How each host expects an access token to be sent over HTTPS. */
export function authFor(host: string, token: string): { username: string; password: string } {
  if (host === 'gitlab.com') return { username: 'oauth2', password: token };
  if (host === 'bitbucket.org') return { username: 'x-token-auth', password: token };
  return { username: 'x-access-token', password: token };
}

/** Where to make a token, shown in the token prompt. */
export function tokenHelp(host: string): { label: string; url: string } | null {
  if (host === 'github.com') return { label: 'Make a GitHub token', url: 'https://github.com/settings/personal-access-tokens/new' };
  if (host === 'gitlab.com') return { label: 'Make a GitLab token', url: 'https://gitlab.com/-/user_settings/personal_access_tokens' };
  if (host === 'codeberg.org') return { label: 'Make a Codeberg token', url: 'https://codeberg.org/user/settings/applications' };
  return null;
}

/** Turns git and network errors into one plain sentence. */
export function explainGitError(err: unknown): string {
  const e = err as { code?: string; message?: string; data?: { statusCode?: number; response?: string; reason?: string } };
  const status = e?.data?.statusCode;
  const msg = e?.message ?? String(err);
  if (e?.code === 'UserCanceledError') return 'Cancelled.';
  if (status === 401 || status === 403) return 'The host refused access. The repository may be private, or the token may be wrong or missing permission.';
  if (status === 404) return 'Repository not found. Check the address, or add a token if it’s private.';
  if (status === 413) return 'This change is too large to send in one go from the browser.';
  if (status === 502 || status === 504) return 'The git host took too long or couldn’t be reached. Try again.';
  if (e?.code === 'FastForwardError' || e?.code === 'MergeNotSupportedError') return 'Your branch and the remote have both changed. MoonCode can only pull when your branch has no new commits of its own.';
  if (e?.code === 'PushRejectedError') return 'The remote has commits you don’t have yet. Pull first, then push again.';
  if (e?.code === 'NotFoundError') return msg;
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'No connection to the git relay. Check your internet connection and try again.';
  if (/QuotaExceeded/i.test(msg)) return 'This device has run out of browser storage. Delete a repository you no longer need and try again.';
  return msg;
}
