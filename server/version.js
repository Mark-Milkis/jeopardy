const { execFileSync, spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const releaseTag = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function versionInfo(fullVersion, gitSha, gitBranch, buildDate) {
  const [version] = fullVersion.split('-');
  const buildMetadata = fullVersion.slice(version.length);
  if (!releaseTag.test(`v${version}`) || !/^(-dev(\.\d+\+[0-9a-f]+)?)?$/.test(buildMetadata)) {
    throw new Error(`Invalid build version: ${fullVersion}`);
  }
  return { version, buildMetadata, fullVersion, gitSha, gitBranch, buildDate };
}

function fromGit(cwd = root, tag) {
  if (tag !== undefined && !releaseTag.test(tag)) {
    throw new Error(`Expected a release tag like v1.2.3, got "${tag}"`);
  }
  const options = { cwd, encoding: 'utf8', windowsHide: true };
  const head = existsSync(path.join(cwd, '.git')) ? spawnSync('git', ['rev-parse', '--short', 'HEAD'], options) : null;
  if (head?.status !== 0) {
    if (tag) throw new Error(`Cannot verify ${tag} without Git history`);
    console.warn('Git history unavailable; using 0.0.0-dev.');
    return versionInfo('0.0.0-dev', 'unknown', 'unknown', null);
  }

  const sha = head.stdout.trim();
  const git = (...args) => execFileSync('git', args, options).trim();
  const branch = git('branch', '--show-current') || 'unknown';
  // `git describe --match` takes globs, not a SemVer pattern. Exclude unrelated and prerelease tags.
  const tags = tag ? [tag] : git('tag', '--list', 'v[0-9]*').split('\n').filter(name => releaseTag.test(name));
  const description = tags.length
    ? git('describe', '--tags', '--long', '--always', ...tags.map(name => `--match=${name}`))
    : '';
  const [nearest, distance] = description.split('-');
  if (tag && (nearest !== tag || distance !== '0')) {
    throw new Error(`Release tag ${tag} does not point to HEAD`);
  }

  const [major, minor, patch] = distance ? nearest.slice(1).split('.') : ['0', '0', '0'];
  const count = distance || git('rev-list', '--count', 'HEAD');
  const fullVersion = count === '0'
    ? nearest.slice(1)
    : `${major}.${minor}.${BigInt(patch) + 1n}-dev.${count}+${sha}`;
  return versionInfo(fullVersion, sha, branch, new Date().toISOString());
}

function getVersion(env = process.env) {
  // Release archives carry the original metadata alongside the server, without a Git checkout.
  if (existsSync(path.join(__dirname, 'build-info.json'))) return require('./build-info.json');
  if (env.VERSION) {
    return versionInfo(env.VERSION, env.GIT_SHA || 'unknown', env.GIT_BRANCH || 'unknown', env.BUILD_DATE || null);
  }
  return fromGit();
}

module.exports = { fromGit, getVersion };

if (require.main === module) {
  if (process.argv[2] === '--env') {
    const info = fromGit(root, process.argv[3]);
    console.log(`VERSION=${info.fullVersion}`);
    console.log(`GIT_SHA=${info.gitSha}`);
    console.log(`GIT_BRANCH=${info.gitBranch}`);
    console.log(`BUILD_DATE=${info.buildDate || ''}`);
  } else {
    console.log(JSON.stringify(getVersion(), null, 2));
  }
}
