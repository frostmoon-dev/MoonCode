import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authFor, explainGitError, parseRepoUrl, uniqueName } from '../src/git/url.ts';

const ok = (input: string) => {
  const r = parseRepoUrl(input);
  if ('error' in r) assert.fail(`${input}: ${r.error}`);
  return r;
};
const err = (input: string) => {
  const r = parseRepoUrl(input);
  assert.ok('error' in r, `${input} should be refused`);
  return r.error;
};

test('parseRepoUrl accepts what people paste', () => {
  const want = { url: 'https://github.com/octocat/Spoon-Knife', host: 'github.com', name: 'Spoon-Knife' };
  for (const s of [
    'octocat/Spoon-Knife',
    ' octocat/Spoon-Knife/ ',
    'github.com/octocat/Spoon-Knife',
    'https://github.com/octocat/Spoon-Knife',
    'https://github.com/octocat/Spoon-Knife/',
    'http://github.com/octocat/Spoon-Knife',
    'https://github.com/octocat/Spoon-Knife/tree/main',
    'https://github.com/octocat/Spoon-Knife/blob/main/README.md',
    'git@github.com:octocat/Spoon-Knife.git',
    'ssh://git@github.com/octocat/Spoon-Knife.git',
  ]) {
    const r = ok(s);
    assert.equal(r.host, want.host, s);
    assert.equal(r.name, want.name, s);
    assert.match(r.url, /^https:\/\/github\.com\/octocat\/Spoon-Knife(\.git)?$/, s);
  }
});

test('parseRepoUrl handles GitLab groups and web suffixes', () => {
  const r = ok('https://gitlab.com/group/sub/project/-/tree/main');
  assert.deepEqual(r, { url: 'https://gitlab.com/group/sub/project', host: 'gitlab.com', name: 'project' });
});

test('parseRepoUrl refuses bad input', () => {
  assert.match(err(''), /Paste/);
  assert.match(err('https://user:secret@github.com/o/r'), /Leave the password or token out/);
  assert.match(err('https://example.com/o/r'), /not example\.com/);
  assert.match(err('github.com/onlyowner'), /owner and the repository/);
  assert.match(err('ftp://github.com/o/r'), /https/);
});

test('uniqueName avoids clashes and odd characters', () => {
  assert.equal(uniqueName('repo', []), 'repo');
  assert.equal(uniqueName('repo', ['repo', 'repo-2']), 'repo-3');
  assert.equal(uniqueName('my repo!', []), 'my-repo-');
  assert.equal(uniqueName('..', []), 'repo');
});

test('authFor uses each host’s token username', () => {
  assert.equal(authFor('github.com', 't').username, 'x-access-token');
  assert.equal(authFor('gitlab.com', 't').username, 'oauth2');
  assert.equal(authFor('bitbucket.org', 't').username, 'x-token-auth');
  assert.equal(authFor('github.com', 't').password, 't');
});

test('explainGitError gives plain sentences', () => {
  const http = (statusCode: number) => ({ code: 'HttpError', message: 'HTTP Error', data: { statusCode } });
  assert.equal(explainGitError({ code: 'UserCanceledError' }), 'Cancelled.');
  assert.match(explainGitError(http(401)), /refused access/);
  assert.match(explainGitError(http(404)), /not found/);
  assert.match(explainGitError(http(413)), /too large/);
  assert.match(explainGitError({ code: 'PushRejectedError', message: '' }), /Pull first/);
  assert.match(explainGitError({ code: 'FastForwardError', message: '' }), /both changed/);
  assert.match(explainGitError(new TypeError('Failed to fetch')), /No connection/);
  assert.match(explainGitError(new Error('QuotaExceededError')), /storage/);
  assert.equal(explainGitError(new Error('Something else')), 'Something else');
});
