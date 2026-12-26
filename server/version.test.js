const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { fromGit, getVersion } = require('./version');

function tempDirectory(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'jeopardy-version-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

test('use the last reachable release tag, counting commits before and after it', t => {
  const cwd = tempDirectory(t);
  const git = (...args) => execFileSync('git', [
    '-c', 'user.name=Version Test', '-c', 'user.email=test@example.org',
    '-c', 'commit.gpgSign=false', '-c', 'tag.gpgSign=false', ...args
  ], { cwd, encoding: 'utf8' }).trim();
  git('init', '-q', '--initial-branch=main');
  git('commit', '--allow-empty', '-qm', 'First');
  const first = fromGit(cwd);
  assert.equal(first.fullVersion, `0.0.1-dev.1+${git('rev-parse', '--short', 'HEAD')}`);
  assert.equal(first.gitBranch, 'main');

  git('tag', 'v3.4.9');
  assert.equal(fromGit(cwd, 'v3.4.9').fullVersion, '3.4.9');
  git('commit', '--allow-empty', '-qm', 'Second');
  git('tag', 'v3.5.0-rc.1');
  git('tag', 'v03.5.0');
  git('commit', '--allow-empty', '-qm', 'Third');
  const dev = fromGit(cwd);
  assert.equal(dev.version, '3.4.10');
  assert.equal(dev.fullVersion, `3.4.10-dev.2+${git('rev-parse', '--short', 'HEAD')}`);
  assert.throws(() => fromGit(cwd, 'v3.4.9'), /does not point to HEAD/);
  assert.throws(() => fromGit(cwd, 'v3.5.0-rc.1'), /Expected a release tag/);

  git('tag', '-a', 'v3.5.0', '-m', 'Release');
  const release = fromGit(cwd);
  assert.equal(release.fullVersion, '3.5.0');
  assert.equal(release.buildMetadata, '');
});

test('an exported build keeps its metadata without Git; a plain source copy is not a release', t => {
  const cwd = tempDirectory(t);
  const local = fromGit(cwd);
  assert.equal(local.fullVersion, '0.0.0-dev');
  assert.equal(local.gitSha, 'unknown');
  assert.equal(local.buildDate, null);
  assert.throws(() => fromGit(cwd, 'v3.4.0'), /without Git history/);

  const env = {
    VERSION: '3.4.1-dev.5+abcdef0', GIT_SHA: 'abcdef0',
    GIT_BRANCH: 'feature/host', BUILD_DATE: '2026-02-10T12:00:00.000Z'
  };
  const version = getVersion(env);
  assert.equal(version.version, '3.4.1');
  assert.equal(version.fullVersion, env.VERSION);
  assert.equal(version.gitSha, env.GIT_SHA);
  assert.equal(version.gitBranch, env.GIT_BRANCH);
  assert.equal(version.buildDate, env.BUILD_DATE);
  assert.throws(() => getVersion({ VERSION: 'not-a-version' }), /Invalid build version/);
});
