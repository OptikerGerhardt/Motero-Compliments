#!/usr/bin/env node
// SHA observation only. Never updates the verified compatibility baseline.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const UPSTREAM = 'OptikerGerhardt/Motero';
const SHA = /^[0-9a-f]{40}$/;
export const SNAPSHOT_RE = /<!-- motero-upstream-snapshot main=([0-9a-f]{40}) reader=([0-9a-f]{40})(?: release=(\d+) release_android=([0-9a-f]{40}) release_reader=([0-9a-f]{40}))? -->/;

export function parseSnapshot(body) {
  const match = String(body || '').match(SNAPSHOT_RE);
  if (!match) return null;
  const [, main, reader, id, android, pin] = match;
  if (!id) return { main, reader };
  const releaseId = Number(id);
  if (!Number.isSafeInteger(releaseId) || releaseId < 1) return null;
  return { main, reader, release: { id: releaseId, android, reader: pin } };
}

export function snapshotMarker(main, reader, release) {
  if (![main, reader].every(s => SHA.test(s))) {
    throw new Error('Invalid SHA pair');
  }
  let published = '';
  if (release) {
    if (!Number.isSafeInteger(release.id) || release.id <= 0 || !SHA.test(release.android) || !SHA.test(release.reader)) {
      throw new Error('Invalid published release pin');
    }
    published = ` release=${release.id} release_android=${release.android} release_reader=${release.reader}`;
  }
  return `<!-- motero-upstream-snapshot main=${main} reader=${reader}${published} -->`;
}

export async function publishedReader(get) {
  const repo = '/repos/' + UPSTREAM;
  // The releases list includes prereleases. The latest endpoint omits them.
  const releases = await get(repo + '/releases?per_page=30');
  const release = releases.filter(r => !r.draft && r.tag_name && Number.isFinite(Date.parse(r.published_at)))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) || b.id - a.id)[0];
  if (!release) return null;
  // The commits endpoint resolves both lightweight and annotated release tags.
  const commit = await get(repo + '/commits/' + encodeURIComponent(release.tag_name));
  const treeSHA = commit.commit?.tree?.sha;
  if (!SHA.test(commit.sha) || !SHA.test(treeSHA)) throw new Error('Cannot resolve published Android commit');
  const tree = await get(repo + '/git/trees/' + treeSHA);
  const pin = tree.tree?.find(entry => entry.path === 'reader' && entry.mode === '160000' && entry.type === 'commit');
  if (!SHA.test(pin?.sha)) throw new Error('Published Android commit has no Reader submodule pin');
  return { id: release.id, tag: release.tag_name, android: commit.sha, reader: pin.sha };
}

export function candidatePath(filename) {
  return /(reader|crop|bound|geometry|folio|bookmark|annotation|margin|layout|render|pdf|test|setting|fit|scroll)/i.test(String(filename));
}

async function github(path, { token, method = 'GET', body } = {}) {
  const response = await fetch('https://api.github.com' + path, {
    method,
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'motero-compliments-upstream-monitor',
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error('GitHub API ' + response.status + ': ' + (result.message || path));
  return result;
}

async function lastObservation(repo, issue, token) {
  let last = null;
  for (let page = 1; page <= 20; page++) {
    const comments = await github('/repos/' + repo + '/issues/' + issue +
      '/comments?per_page=100&page=' + page, { token });
    for (const comment of comments) {
      const snapshot = parseSnapshot(comment.body);
      if (snapshot) last = snapshot;
    }
    if (comments.length < 100) return last;
  }
  throw new Error('Too many issue comments; extend pagination before continuing');
}

async function relevantPaths(previous, current, token) {
  if (!previous || !current || previous === current) return [];
  try {
    const comparison = await github('/repos/' + UPSTREAM + '/compare/' + previous + '...' + current, { token });
    const files = (comparison.files || []).map(f => f.filename).filter(candidatePath);
    const lines = files.slice(0, 12).map(name => '- ' + String(name).replace(/[\r\n]/g, ' '));
    if (files.length > 12) lines.push('- Further candidate files omitted; inspect full diff');
    if ((comparison.files || []).length >= 300) lines.push('- GitHub compare may truncate file lists');
    return lines;
  } catch (error) {
    console.warn('Commit comparison unavailable: ' + error.message);
    return ['- Unable to list changes; inspect commits manually'];
  }
}

function compareUrl(a, b) {
  return a && b && a !== b ? 'https://github.com/' + UPSTREAM + '/compare/' + a + '...' + b : null;
}

async function main() {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY || 'OptikerGerhardt/Motero-Compliments';
  const issue = Number(process.env.TRACKING_ISSUE || 15);
  if (!token) throw new Error('GitHub token is missing');
  if (!Number.isInteger(issue) || issue < 1) throw new Error('Invalid tracking issue');

  const [mainRef, readerRef, release, previous] = await Promise.all([
    github('/repos/' + UPSTREAM + '/git/ref/heads/main', { token }),
    github('/repos/' + UPSTREAM + '/git/ref/heads/reader', { token }),
    publishedReader(path => github(path, { token })),
    lastObservation(repo, issue, token)
  ]);
  const current = { main: mainRef.object?.sha, reader: readerRef.object?.sha };
  const marker = snapshotMarker(current.main, current.reader, release);

  if (previous && snapshotMarker(previous.main, previous.reader, previous.release) === marker) {
    console.log('Upstream branches and published Reader pin are unchanged.');
    return;
  }
  const [mainPaths, readerPaths, releasedReaderPaths] = await Promise.all([
    relevantPaths(previous?.main, current.main, token),
    relevantPaths(previous?.reader, current.reader, token),
    relevantPaths(previous?.release?.reader, release?.reader, token)
  ]);

  const mainLink = compareUrl(previous?.main, current.main);
  const readerLink = compareUrl(previous?.reader, current.reader);
  const releaseDiff = compareUrl(previous?.release?.reader, release?.reader);
  const releaseTag = release && encodeURIComponent(release.tag);
  const lines = [
    '## Automated Motero upstream observation',
    '',
    '**Detection only. No claim of functional compatibility or successful tests.**',
    '',
    '- Android main: ' + current.main + (mainLink ? ' ([diff](' + mainLink + '))' : ' (initial observation)'),
    '- Reader branch: ' + current.reader + (readerLink ? ' ([diff](' + readerLink + '))' : ''),
    ...(release ? [
      `- Published Android build [${releaseTag}](https://github.com/${UPSTREAM}/releases/tag/${releaseTag}) at ${release.android}`,
      '- Published Reader pin: ' + release.reader + (releaseDiff ? ' ([diff](' + releaseDiff + '))' : '')
    ] : ['- No published Android build found']),
    '',
    '### Candidate paths (filename heuristic only)',
    '**Android:**', ...(mainPaths.length ? mainPaths : ['- No new candidates / first observation']),
    '**Reader:**', ...(readerPaths.length ? readerPaths : ['- No new candidates / first observation']),
    '**Published Reader pin:**', ...(releasedReaderPaths.length ? releasedReaderPaths : ['- No new candidates / first observation']),
    '',
    'Agent 1: inspect relevant upstream changes and tests, create small non-duplicate issues,',
    'and distinguish observed commits from independently verified compatibility.',
    'Do not update the verified baseline automatically.',
    '',
    marker
  ];
  if (process.argv.includes('--dry-run')) {
    console.log(lines.join('\n'));
    return;
  }
  await github('/repos/' + repo + '/issues/' + issue + '/comments', {
    token, method: 'POST', body: { body: lines.join('\n') }
  });
  console.log('Posted upstream observation to issue #' + issue);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
