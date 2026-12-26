// A small client of GitHub's REST API for the CI decisions of scripts/ci.mjs (ADR-0068): JSON in,
// JSON out, and every answer that is not a plain success throws, so no caller can read an error as
// "nothing found".

/** The most pages a list may have; a longer one throws instead of being cut short. */
const MAX_PAGES = 10;
const PER_PAGE = 100;

/**
 * @typedef {{
 *   get: (path: string) => Promise<any>,
 *   list: (path: string, key?: string) => Promise<any[]>,
 *   send: (method: 'POST' | 'PATCH', path: string, body: object) => Promise<any>,
 * }} GithubApi
 */

/**
 * @param {{ token: string, repo: string, base?: string, fetch?: typeof globalThis.fetch }} options
 *   `repo` is `owner/name`; paths are relative to it
 * @returns {GithubApi}
 */
export function githubApi({
  token,
  repo,
  base = 'https://api.github.com',
  fetch = globalThis.fetch,
}) {
  if (!token) throw new Error('GitHub API: no token');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('GitHub API: no repository');

  /** @param {string} method @param {string} path @param {object} [body] */
  async function call(method, path, body) {
    const response = await fetch(`${base}/repos/${repo}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      const error = new Error(`GitHub API: ${method} ${path} answered ${response.status}`);
      throw Object.assign(error, { status: response.status });
    }
    return response.json();
  }

  return {
    get: (path) => call('GET', path),
    send: call,
    /** Every item of a list; `key` names the array of an answer that wraps it with a count. */
    async list(path, key) {
      const items = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const answer = await call(
          'GET',
          `${path}${path.includes('?') ? '&' : '?'}per_page=${PER_PAGE}&page=${page}`,
        );
        const part = key ? answer?.[key] : answer;
        if (!Array.isArray(part)) throw new Error(`GitHub API: ${path} is not a list`);
        items.push(...part);
        if (part.length < PER_PAGE) return items;
      }
      throw new Error(`GitHub API: ${path} is longer than ${MAX_PAGES * PER_PAGE} items`);
    },
  };
}
