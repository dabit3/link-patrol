#!/usr/bin/env node

/**
 * link-patrol - Validate external links in documentation and code
 */

import { program } from 'commander';
import { glob } from 'glob';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, relative } from 'path';
import ora from 'ora';
import chalk from 'chalk';

import { extractUrls, shouldScanFile, SCANNABLE_EXTENSIONS } from '../lib/extractor.js';
import { checkUrls, categorizeResult } from '../lib/checker.js';
import { generateConsoleReport, generateJsonReport, generateMarkdownReport } from '../lib/reporter.js';

program
  .name('link-patrol')
  .description('Validate external links in documentation and code')
  .version('1.0.0')
  .argument('[paths...]', 'Files or directories to scan', ['.'])
  .option('-c, --concurrency <number>', 'Concurrent requests', '5')
  .option('-t, --timeout <ms>', 'Request timeout in ms', '10000')
  .option('--include <patterns...>', 'File patterns to include')
  .option('--exclude <patterns...>', 'File patterns to exclude', ['node_modules/**', '.git/**', 'vendor/**', 'dist/**', 'build/**'])
  .option('--check-content', 'Hash content for drift detection')
  .option('-v, --verbose', 'Show detailed output')
  .option('--show-ok', 'Show OK links in output')
  .option('-o, --output <file>', 'Write report to file')
  .option('--format <type>', 'Report format: console, json, markdown', 'console')
  .option('--fail-on-broken', 'Exit with code 1 if broken links found', true)
  .option('--no-fail-on-broken', 'Do not fail on broken links')
  .action(async (paths, options) => {
    const spinner = ora('Scanning files...').start();
    
    try {
      // Find files to scan
      const files = await findFiles(paths, options);
      
      if (files.length === 0) {
        spinner.warn('No scannable files found');
        console.log(chalk.gray(`Scannable extensions: ${SCANNABLE_EXTENSIONS.join(', ')}`));
        process.exit(0);
      }
      
      spinner.text = `Found ${files.length} files, extracting links...`;
      
      // Extract links from files
      const allLinks = [];
      for (const file of files) {
        try {
          const content = readFileSync(file, 'utf-8');
          const links = extractUrls(content, relative(process.cwd(), file));
          allLinks.push(...links);
        } catch (e) {
          // Skip files we can't read
        }
      }
      
      // Dedupe by URL for checking (but keep all for reporting)
      const uniqueUrls = [...new Set(allLinks.map(l => l.url))];
      
      if (allLinks.length === 0) {
        spinner.succeed('No external links found');
        process.exit(0);
      }
      
      spinner.text = `Checking ${uniqueUrls.length} unique URLs...`;
      
      // Check URLs
      const results = await checkUrls(allLinks, {
        concurrency: parseInt(options.concurrency, 10),
        timeout: parseInt(options.timeout, 10),
        checkContent: options.checkContent,
      }, (current, total) => {
        spinner.text = `Checking URLs... ${current}/${total}`;
      });
      
      spinner.stop();
      
      // Generate report
      let exitCode = 0;
      
      switch (options.format) {
        case 'json': {
          const report = generateJsonReport(results);
          if (options.output) {
            writeFileSync(options.output, JSON.stringify(report, null, 2));
            console.log(chalk.green(`Report written to ${options.output}`));
          } else {
            console.log(JSON.stringify(report, null, 2));
          }
          exitCode = report.summary.broken > 0 ? 1 : 0;
          break;
        }
        
        case 'markdown': {
          const report = generateMarkdownReport(results);
          if (options.output) {
            writeFileSync(options.output, report);
            console.log(chalk.green(`Report written to ${options.output}`));
          } else {
            console.log(report);
          }
          const broken = results.filter(r => !r.ok && !r.error?.includes('Timeout'));
          exitCode = broken.length > 0 ? 1 : 0;
          break;
        }
        
        default:
          exitCode = generateConsoleReport(results, {
            verbose: options.verbose,
            showOk: options.showOk,
          });
      }
      
      if (options.failOnBroken && exitCode > 0) {
        process.exit(1);
      }
      
    } catch (error) {
      spinner.fail(`Error: ${error.message}`);
      if (options.verbose) {
        console.error(error);
      }
      process.exit(1);
    }
  });

/**
 * Find files to scan
 */
async function findFiles(paths, options) {
  const files = [];
  
  for (const p of paths) {
    const absPath = resolve(process.cwd(), p);
    
    // Check if it's a single file
    if (existsSync(absPath) && !absPath.includes('*')) {
      const stat = await import('fs').then(fs => fs.promises.stat(absPath));
      if (stat.isFile() && shouldScanFile(absPath)) {
        files.push(absPath);
        continue;
      }
    }
    
    // Glob pattern
    const patterns = options.include || ['**/*'];
    const globPatterns = patterns.map(pat => {
      if (p === '.') return pat;
      return `${p}/${pat}`;
    });
    
    const matches = await glob(globPatterns, {
      cwd: process.cwd(),
      ignore: options.exclude,
      nodir: true,
      absolute: true,
    });
    
    files.push(...matches.filter(shouldScanFile));
  }
  
  return [...new Set(files)];
}

program.parse();
