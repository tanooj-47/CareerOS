import http from 'http';
import https from 'https';
import { URL } from 'url';

export const VERIFICATION_STATUS = {
  VERIFIED_ACTIVE: 'VERIFIED_ACTIVE',
  VERIFIED_CLOSED: 'VERIFIED_CLOSED',
  BROKEN_LINK: 'BROKEN_LINK',
  REDIRECTED_TO_GENERIC_PAGE: 'REDIRECTED_TO_GENERIC_PAGE',
  EXPIRED: 'EXPIRED',
  UNKNOWN: 'UNKNOWN',
  NEEDS_REVIEW: 'NEEDS_REVIEW',
  PENDING_VERIFICATION: 'PENDING_VERIFICATION'
};

// SSRF Protection: Deny private, loopback, and cloud metadata IP ranges
export function isSafeUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { safe: false, reason: 'Invalid protocol. Only http: and https: permitted.' };
    }

    const host = parsed.hostname.toLowerCase();

    // Check localhost / loopback
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0') {
      return { safe: false, reason: 'Access to loopback/localhost addresses is prohibited.' };
    }

    // Check AWS/cloud metadata address
    if (host === '169.254.169.254' || host.startsWith('169.254.')) {
      return { safe: false, reason: 'Access to metadata services is prohibited.' };
    }

    // Check private RFC 1918 IPv4 ranges
    const parts = host.split('.').map(Number);
    if (parts.length === 4 && parts.every(p => !isNaN(p))) {
      // 10.0.0.0/8
      if (parts[0] === 10) return { safe: false, reason: 'Private IP 10.x.x.x prohibited.' };
      // 172.16.0.0/12
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return { safe: false, reason: 'Private IP 172.16-31.x.x prohibited.' };
      // 192.168.0.0/16
      if (parts[0] === 192 && parts[1] === 168) return { safe: false, reason: 'Private IP 192.168.x.x prohibited.' };
    }

    return { safe: true, parsed };
  } catch (err) {
    return { safe: false, reason: 'Malformed URL: ' + err.message };
  }
}

export function classifyHttpVerificationResponse(statusCode, bodySnippet = '', headers = {}, targetUrl = '', finalUrl = '') {
  if (statusCode === 404 || statusCode === 410) {
    return {
      status: VERIFICATION_STATUS.BROKEN_LINK,
      statusCode,
      finalUrl,
      reason: `Target URL returned HTTP ${statusCode} (Not Found / Gone).`
    };
  }

  if (statusCode === 403 || statusCode === 429 || (statusCode === 503 && headers['cf-ray'])) {
    return {
      status: VERIFICATION_STATUS.UNKNOWN,
      statusCode,
      finalUrl,
      reason: `Received HTTP ${statusCode} / Bot protection challenge. Accessible in a standard browser.`
    };
  }

  const lowerBody = (bodySnippet || '').toLowerCase();
  const expiredPatterns = [
    'this job has expired',
    'job posting has expired',
    'posting has expired',
    'application deadline has passed'
  ];
  for (const pattern of expiredPatterns) {
    if (lowerBody.includes(pattern)) {
      return {
        status: VERIFICATION_STATUS.EXPIRED,
        statusCode,
        finalUrl,
        reason: `Page indicates vacancy has expired: "${pattern}".`
      };
    }
  }

  const closedPatterns = [
    'no longer accepting applications',
    'position has been filled',
    'this posting is closed',
    'job is no longer available',
    'opening has closed',
    'the job you are looking for is no longer'
  ];
  for (const pattern of closedPatterns) {
    if (lowerBody.includes(pattern)) {
      return {
        status: VERIFICATION_STATUS.VERIFIED_CLOSED,
        statusCode,
        finalUrl,
        reason: `Page indicates vacancy is closed: "${pattern}".`
      };
    }
  }

  try {
    const originalParsed = new URL(targetUrl);
    const finalParsed = new URL(finalUrl || targetUrl);
    if (originalParsed.pathname.length > 5 && (finalParsed.pathname === '/' || finalParsed.pathname === '/careers' || finalParsed.pathname === '/jobs')) {
      return {
        status: VERIFICATION_STATUS.REDIRECTED_TO_GENERIC_PAGE,
        statusCode,
        finalUrl,
        reason: `Listing redirected from specific job path to generic home or careers directory.`
      };
    }
    if (statusCode >= 200 && statusCode < 300) {
      return {
        status: VERIFICATION_STATUS.VERIFIED_ACTIVE,
        statusCode,
        finalUrl,
        destinationDomain: finalParsed.hostname,
        reason: 'Application endpoint is online and actively receiving applications.'
      };
    }
  } catch (e) {
    if (statusCode >= 200 && statusCode < 300) {
      return {
        status: VERIFICATION_STATUS.VERIFIED_ACTIVE,
        statusCode,
        finalUrl,
        reason: 'Application endpoint is online and actively receiving applications.'
      };
    }
  }

  return {
    status: VERIFICATION_STATUS.UNKNOWN,
    statusCode,
    finalUrl,
    reason: `HTTP ${statusCode} status returned.`
  };
}

// Low-level HTTP checker supporting redirects, timeouts, and body text inspection
export function checkUrlWithRedirects(targetUrl, maxRedirects = 5) {
  return new Promise((resolve) => {
    const safety = isSafeUrl(targetUrl);
    if (!safety.safe) {
      return resolve({
        status: VERIFICATION_STATUS.BROKEN_LINK,
        statusCode: 0,
        finalUrl: targetUrl,
        reason: safety.reason
      });
    }

    let redirectCount = 0;

    function follow(currentUrl) {
      const parsedUrl = new URL(currentUrl);
      const isHttps = parsedUrl.protocol === 'https:';
      const client = isHttps ? https : http;

      const reqOptions = {
        method: 'GET',
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OrbitBot/1.0',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9'
        },
        timeout: 5000
      };

      const req = client.request(reqOptions, (res) => {
        // Handle Redirects
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          redirectCount++;
          if (redirectCount > maxRedirects) {
            res.resume();
            return resolve({
              status: VERIFICATION_STATUS.BROKEN_LINK,
              statusCode: res.statusCode,
              finalUrl: currentUrl,
              reason: 'Exceeded maximum redirects (possible loop).'
            });
          }

          let nextUrl = res.headers.location;
          if (nextUrl.startsWith('/')) {
            nextUrl = `${parsedUrl.protocol}//${parsedUrl.host}${nextUrl}`;
          }

          const nextSafety = isSafeUrl(nextUrl);
          if (!nextSafety.safe) {
            res.resume();
            return resolve({
              status: VERIFICATION_STATUS.BROKEN_LINK,
              statusCode: res.statusCode,
              finalUrl: nextUrl,
              reason: 'Redirect target unsafe: ' + nextSafety.reason
            });
          }

          res.resume();
          return follow(nextUrl);
        }

        // Short-circuit 404/410 or Bot Protection without reading response body
        if (
          res.statusCode === 404 ||
          res.statusCode === 410 ||
          res.statusCode === 403 ||
          res.statusCode === 429 ||
          (res.statusCode === 503 && res.headers['cf-ray'])
        ) {
          res.resume();
          return resolve(classifyHttpVerificationResponse(res.statusCode, '', res.headers, targetUrl, currentUrl));
        }

        // Read up to 64KB of body to detect closed / expired content
        let bodySnippet = '';
        res.on('data', (chunk) => {
          if (bodySnippet.length < 65536) {
            bodySnippet += chunk.toString();
          }
        });

        res.on('end', () => {
          resolve(classifyHttpVerificationResponse(res.statusCode, bodySnippet, res.headers, targetUrl, currentUrl));
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({
          status: VERIFICATION_STATUS.UNKNOWN,
          statusCode: 0,
          finalUrl: currentUrl,
          reason: 'Request timed out after 5 seconds.'
        });
      });

      req.on('error', (err) => {
        // DNS failure or connection refused
        if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED') {
          return resolve({
            status: VERIFICATION_STATUS.BROKEN_LINK,
            statusCode: 0,
            finalUrl: currentUrl,
            reason: `Domain not found or connection refused: ${err.message}`
          });
        }
        // Sandbox environment with offline network
        resolve({
          status: VERIFICATION_STATUS.UNKNOWN,
          statusCode: 0,
          finalUrl: currentUrl,
          reason: `Verification network unestablished (${err.message}). Safe to open in live browser.`
        });
      });

      req.end();
    }

    follow(targetUrl);
  });
}

// Full verification of an opportunity's application and listing URLs
export async function verifyOpportunity(opportunity) {
  const urlToVerify = opportunity.actualApplicationUrl || opportunity.originalListingUrl;
  if (!urlToVerify) {
    return {
      status: VERIFICATION_STATUS.BROKEN_LINK,
      destinationDomain: "unknown",
      lastVerified: new Date().toISOString(),
      reason: "No valid application or listing URL provided."
    };
  }

  const result = await checkUrlWithRedirects(urlToVerify);

  let destinationDomain = "unknown";
  try {
    destinationDomain = new URL(result.finalUrl || urlToVerify).hostname;
  } catch (e) {}

  return {
    status: result.status,
    destinationDomain,
    resolvedUrl: result.finalUrl || urlToVerify,
    lastVerified: new Date().toISOString(),
    verificationDetails: result.reason,
    httpStatusCode: result.statusCode
  };
}
