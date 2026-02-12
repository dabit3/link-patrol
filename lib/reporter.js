/**
 * Report formatting and output
 */

import chalk from 'chalk';
import { categorizeResult } from './checker.js';

const CATEGORY_LABELS = {
  ok: { label: 'OK', color: 'green', icon: '✓' },
  redirected: { label: 'Redirected', color: 'yellow', icon: '→' },
  not_found: { label: '404 Not Found', color: 'red', icon: '✗' },
  forbidden: { label: '403 Forbidden', color: 'red', icon: '⊘' },
  unauthorized: { label: '401 Unauthorized', color: 'red', icon: '⊘' },
  server_error: { label: 'Server Error', color: 'red', icon: '!' },
  http_error: { label: 'HTTP Error', color: 'red', icon: '!' },
  timeout: { label: 'Timeout', color: 'yellow', icon: '⏱' },
  dns_error: { label: 'DNS Error', color: 'red', icon: '?' },
  connection_refused: { label: 'Connection Refused', color: 'red', icon: '⊗' },
  error: { label: 'Error', color: 'red', icon: '!' },
};

/**
 * Generate console report
 */
export function generateConsoleReport(results, options = {}) {
  const { verbose = false, showOk = false } = options;
  
  const byCategory = groupByCategory(results);
  const broken = results.filter(r => !r.ok && !r.error?.includes('Timeout'));
  const warnings = results.filter(r => categorizeResult(r) === 'redirected' || categorizeResult(r) === 'timeout');
  
  console.log('\n' + chalk.bold.underline('Link Patrol Report'));
  console.log(chalk.gray(`Scanned ${results.length} links\n`));
  
  // Summary
  const okCount = byCategory.ok?.length || 0;
  const brokenCount = broken.length;
  const warningCount = warnings.length;
  
  console.log(chalk.bold('Summary:'));
  console.log(chalk.green(`  ${okCount} OK`));
  if (warningCount > 0) console.log(chalk.yellow(`  ${warningCount} Warnings`));
  if (brokenCount > 0) console.log(chalk.red(`  ${brokenCount} Broken`));
  console.log();
  
  // Broken links (always show)
  if (brokenCount > 0) {
    console.log(chalk.bold.red('Broken Links:'));
    for (const result of broken) {
      printResult(result, true);
    }
    console.log();
  }
  
  // Warnings
  if (warningCount > 0 && (verbose || !brokenCount)) {
    console.log(chalk.bold.yellow('Warnings:'));
    for (const result of warnings) {
      printResult(result, verbose);
    }
    console.log();
  }
  
  // OK links (only in verbose mode)
  if (showOk && okCount > 0) {
    console.log(chalk.bold.green('OK:'));
    for (const result of byCategory.ok || []) {
      printResult(result, false);
    }
    console.log();
  }
  
  // Exit status recommendation
  if (brokenCount > 0) {
    console.log(chalk.red.bold(`Found ${brokenCount} broken link(s). Fix these before shipping!`));
    return 1;
  }
  
  if (warningCount > 0) {
    console.log(chalk.yellow(`Found ${warningCount} warning(s). Consider reviewing.`));
    return 0;
  }
  
  console.log(chalk.green.bold('All links are valid!'));
  return 0;
}

/**
 * Print a single result
 */
function printResult(result, showDetails) {
  const category = categorizeResult(result);
  const { label, color, icon } = CATEGORY_LABELS[category];
  const colorFn = chalk[color];
  
  console.log(`  ${colorFn(icon)} ${result.url}`);
  
  if (showDetails) {
    console.log(chalk.gray(`    File: ${result.file}:${result.line}`));
    if (result.status) {
      console.log(chalk.gray(`    Status: ${result.status} ${result.statusText || ''}`));
    }
    if (result.error) {
      console.log(chalk.gray(`    Error: ${result.error}`));
    }
    if (result.redirected && result.finalUrl) {
      console.log(chalk.gray(`    Redirects to: ${result.finalUrl}`));
    }
    if (result.context) {
      console.log(chalk.gray(`    Context: "${result.context.substring(0, 60)}${result.context.length > 60 ? '...' : ''}"`));
    }
  }
}

/**
 * Group results by category
 */
function groupByCategory(results) {
  const groups = {};
  for (const result of results) {
    const cat = categorizeResult(result);
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(result);
  }
  return groups;
}

/**
 * Generate JSON report
 */
export function generateJsonReport(results) {
  const byCategory = groupByCategory(results);
  
  return {
    summary: {
      total: results.length,
      ok: byCategory.ok?.length || 0,
      broken: Object.entries(byCategory)
        .filter(([cat]) => ['not_found', 'dns_error', 'connection_refused', 'error', 'server_error', 'http_error'].includes(cat))
        .reduce((sum, [, arr]) => sum + arr.length, 0),
      warnings: (byCategory.redirected?.length || 0) + (byCategory.timeout?.length || 0),
    },
    results: results.map(r => ({
      url: r.url,
      file: r.file,
      line: r.line,
      status: r.status,
      category: categorizeResult(r),
      error: r.error,
      redirectedTo: r.redirected ? r.finalUrl : undefined,
      responseTime: r.responseTime,
    })),
  };
}

/**
 * Generate Markdown report
 */
export function generateMarkdownReport(results) {
  const byCategory = groupByCategory(results);
  const broken = results.filter(r => !r.ok && !r.error?.includes('Timeout'));
  
  let md = '# Link Patrol Report\n\n';
  md += `Scanned **${results.length}** links.\n\n`;
  
  // Summary table
  md += '## Summary\n\n';
  md += '| Status | Count |\n';
  md += '|--------|-------|\n';
  md += `| OK | ${byCategory.ok?.length || 0} |\n`;
  md += `| Broken | ${broken.length} |\n`;
  md += `| Warnings | ${(byCategory.redirected?.length || 0) + (byCategory.timeout?.length || 0)} |\n\n`;
  
  if (broken.length > 0) {
    md += '## Broken Links\n\n';
    md += '| URL | File | Status |\n';
    md += '|-----|------|--------|\n';
    for (const r of broken) {
      const status = r.error || `${r.status} ${r.statusText || ''}`;
      md += `| ${r.url} | ${r.file}:${r.line} | ${status} |\n`;
    }
    md += '\n';
  }
  
  return md;
}
