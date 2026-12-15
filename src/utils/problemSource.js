/**
 * Validates external problem URLs and extracts consistent platform metadata
 * for both DSA Planner and Daily Challenges. Never fabricates URLs.
 */
export function getProblemSourceInfo(problem) {
  if (!problem) {
    return { hasExternalUrl: false, url: null, platformName: 'Orbit Problem Bank' };
  }

  const rawUrl = problem.leetcodeUrl || problem.sourceUrl || problem.externalUrl || problem.url || null;
  let validUrl = null;
  let inferredPlatform = problem.platform || null;

  if (typeof rawUrl === 'string' && rawUrl.trim()) {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        validUrl = parsed.toString();
        const host = parsed.hostname.toLowerCase();
        if (!inferredPlatform) {
          if (host.includes('leetcode.com')) inferredPlatform = 'LeetCode';
          else if (host.includes('geeksforgeeks.org')) inferredPlatform = 'GeeksforGeeks';
          else if (host.includes('codeforces.com')) inferredPlatform = 'Codeforces';
          else if (host.includes('hackerrank.com')) inferredPlatform = 'HackerRank';
          else inferredPlatform = host.replace(/^www\./, '');
        }
      }
    } catch {
      validUrl = null;
    }
  }

  return {
    hasExternalUrl: Boolean(validUrl),
    url: validUrl,
    platformName: inferredPlatform || 'Orbit Problem Bank'
  };
}
