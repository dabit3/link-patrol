/**
 * Check URL validity and optionally detect content changes
 */

import { createHash } from 'crypto';

const USER_AGENT = 'link-patrol/1.0 (https://github.com/dabit3/link-patrol)';
const DEFAULT_TIMEOUT = 10000;

/**
 * Check a single URL
 * @param {string} url - URL to check
 * @param {Object} options - Check options
 * @returns {Promise<CheckResult>}
 */
export async function checkUrl(url, options = {}) {
  const { timeout = DEFAULT_TIMEOUT, checkContent = false } = options;
  const startTime = Date.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    // First try HEAD request (faster, less bandwidth)
    let response = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
      redirect: 'follow',
    });
    
    // Some servers don't support HEAD, fall back to GET
    if (response.status === 405 || response.status === 403) {
      response = await fetch(url, {
        method: 'GET',
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
        redirect: 'follow',
      });
    }
    
    clearTimeout(timeoutId);
    
    const result = {
      url,
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      redirected: response.redirected,
      finalUrl: response.url,
      responseTime: Date.now() - startTime,
      contentType: response.headers.get('content-type'),
    };
    
    // Optionally hash content for drift detection
    if (checkContent && response.ok) {
      try {
        const controller2 = new AbortController();
        const timeoutId2 = setTimeout(() => controller2.abort(), timeout);
        
        const getResponse = await fetch(url, {
          method: 'GET',
          headers: { 'User-Agent': USER_AGENT },
          signal: controller2.signal,
          redirect: 'follow',
        });
        
        clearTimeout(timeoutId2);
        
        const text = await getResponse.text();
        result.contentHash = createHash('sha256').update(text).digest('hex').substring(0, 16);
        result.contentLength = text.length;
      } catch (e) {
        // Content check failed, but URL is still valid
        result.contentCheckError = e.message;
      }
    }
    
    return result;
  } catch (error) {
    return {
      url,
      ok: false,
      error: error.name === 'AbortError' ? 'Timeout' : error.message,
      responseTime: Date.now() - startTime,
    };
  }
}

/**
 * Check multiple URLs with concurrency control
 * @param {Array<{url: string}>} links - Links to check
 * @param {Object} options - Options including concurrency
 * @param {Function} onProgress - Progress callback
 * @returns {Promise<Array<CheckResult>>}
 */
export async function checkUrls(links, options = {}, onProgress = null) {
  const { concurrency = 5, ...checkOptions } = options;
  const results = [];
  const uniqueUrls = [...new Set(links.map(l => l.url))];
  const urlToResult = new Map();
  
  // Process in batches
  for (let i = 0; i < uniqueUrls.length; i += concurrency) {
    const batch = uniqueUrls.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(url => checkUrl(url, checkOptions))
    );
    
    for (const result of batchResults) {
      urlToResult.set(result.url, result);
    }
    
    if (onProgress) {
      onProgress(Math.min(i + concurrency, uniqueUrls.length), uniqueUrls.length);
    }
  }
  
  // Map results back to original links (preserving file/line info)
  for (const link of links) {
    const checkResult = urlToResult.get(link.url);
    results.push({
      ...link,
      ...checkResult,
    });
  }
  
  return results;
}

/**
 * Categorize check result
 */
export function categorizeResult(result) {
  if (result.error) {
    if (result.error === 'Timeout') return 'timeout';
    if (result.error.includes('ENOTFOUND')) return 'dns_error';
    if (result.error.includes('ECONNREFUSED')) return 'connection_refused';
    return 'error';
  }
  
  if (!result.ok) {
    if (result.status === 404) return 'not_found';
    if (result.status === 403) return 'forbidden';
    if (result.status === 401) return 'unauthorized';
    if (result.status >= 500) return 'server_error';
    return 'http_error';
  }
  
  if (result.redirected && result.finalUrl !== result.url) {
    return 'redirected';
  }
  
  return 'ok';
}
