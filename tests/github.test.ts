import test from 'node:test';
import assert from 'node:assert/strict';
import { filterGitHubRepos, normalizeGitHubUsername, suggestAuthorEmail, type GitHubRepo } from '../src/git/github.ts';

const sample: GitHubRepo[] = [
  {
    id: 1,
    name: 'MoonCode',
    fullName: 'frostmoon-dev/MoonCode',
    url: 'https://github.com/frostmoon-dev/MoonCode',
    description: 'Browser IDE with Monaco',
    private: false,
    language: 'TypeScript',
    updatedAt: 1700000000000,
    defaultBranch: 'main',
  },
  {
    id: 2,
    name: 'secret-notes',
    fullName: 'frostmoon-dev/secret-notes',
    url: 'https://github.com/frostmoon-dev/secret-notes',
    description: 'Private journal',
    private: true,
    language: 'Markdown',
    updatedAt: 1700000001000,
    defaultBranch: 'main',
  },
];

test('normalizeGitHubUsername strips URLs, @ prefix, and paths', () => {
  assert.equal(normalizeGitHubUsername('@frostmoon-dev'), 'frostmoon-dev');
  assert.equal(normalizeGitHubUsername('https://github.com/frostmoon-dev/MoonCode'), 'frostmoon-dev');
  assert.equal(normalizeGitHubUsername('github.com/frostmoon-dev/'), 'frostmoon-dev');
  assert.equal(normalizeGitHubUsername('  frostmoon-dev  '), 'frostmoon-dev');
});

test('suggestAuthorEmail prefers explicit email and falls back to noreply', () => {
  assert.equal(suggestAuthorEmail({ id: 42, login: 'ada', email: 'ada@example.com' }), 'ada@example.com');
  assert.equal(suggestAuthorEmail({ id: 42, login: 'ada', email: null }), '42+ada@users.noreply.github.com');
});

test('filterGitHubRepos filters by visibility and matches name, description, and language', () => {
  assert.equal(filterGitHubRepos(sample, '', 'all').length, 2);
  assert.deepEqual(filterGitHubRepos(sample, '', 'private').map((r) => r.name), ['secret-notes']);
  assert.deepEqual(filterGitHubRepos(sample, '', 'public').map((r) => r.name), ['MoonCode']);
  assert.deepEqual(filterGitHubRepos(sample, 'monaco', 'all').map((r) => r.name), ['MoonCode']);
  assert.deepEqual(filterGitHubRepos(sample, 'markdown', 'all').map((r) => r.name), ['secret-notes']);
});
