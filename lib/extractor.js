/**
 * Extract URLs from various file types
 */

// Match URLs in markdown links, inline URLs, and code comments
const URL_PATTERNS = [
  // Markdown links: [text](url)
  /\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g,
  // Standalone URLs
  /(?<![(\[])https?:\/\/[^\s<>\[\]()'"`,]+/g,
  // HTML href/src
  /(?:href|src)=["'](https?:\/\/[^"']+)["']/gi,
];

// File extensions to scan
const SCANNABLE_EXTENSIONS = [
  '.md', '.markdown', '.mdx',
  '.js', '.jsx', '.ts', '.tsx',
  '.py', '.rb', '.go', '.rs',
  '.html', '.htm', '.vue', '.svelte',
  '.json', '.yaml', '.yml', '.toml',
  '.txt', '.rst',
];

/**
 * Extract URLs from file content
 * @param {string} content - File content
 * @param {string} filePath - Path to the file (for context)
 * @returns {Array<{url: string, line: number, context: string}>}
 */
export function extractUrls(content, filePath) {
  const results = [];
  const seenUrls = new Set();
  const lines = content.split('\n');

  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    const line = lines[lineNum];
    
    for (const pattern of URL_PATTERNS) {
      // Reset regex state
      pattern.lastIndex = 0;
      let match;
      
      while ((match = pattern.exec(line)) !== null) {
        // Get the URL (might be in group 1 or 2 depending on pattern)
        let url = match[2] || match[1] || match[0];
        
        // Clean up URL
        url = url.replace(/[.,;:!?)\]}>'"]+$/, '');
        
        // Skip duplicates within same file
        const key = `${url}:${lineNum + 1}`;
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        
        // Skip common false positives
        if (shouldSkip(url)) continue;
        
        results.push({
          url,
          line: lineNum + 1,
          context: line.trim().substring(0, 100),
          file: filePath,
        });
      }
    }
  }

  return results;
}

/**
 * Check if URL should be skipped
 */
function shouldSkip(url) {
  const skipPatterns = [
    /localhost/i,
    /127\.0\.0\.1/,
    /0\.0\.0\.0/,
    /example\.com/i,
    /example\.org/i,
    /placeholder/i,
    /your-.*\.com/i,
    /xxx/i,
    /schema\.org/i,
    /w3\.org\/\d{4}/,
  ];
  
  return skipPatterns.some(p => p.test(url));
}

/**
 * Check if file should be scanned based on extension
 */
export function shouldScanFile(filePath) {
  const ext = filePath.substring(filePath.lastIndexOf('.')).toLowerCase();
  return SCANNABLE_EXTENSIONS.includes(ext);
}

export { SCANNABLE_EXTENSIONS };
