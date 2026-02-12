import { test } from 'node:test';
import assert from 'node:assert';
import { extractUrls } from '../lib/extractor.js';

test('extracts markdown links', () => {
  const content = 'Check out [this link](https://github.com/test/repo)';
  const results = extractUrls(content, 'test.md');
  
  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].url, 'https://github.com/test/repo');
  assert.strictEqual(results[0].line, 1);
});

test('extracts standalone URLs', () => {
  const content = 'Visit https://example-real-site.dev for more info';
  const results = extractUrls(content, 'test.md');
  
  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].url, 'https://example-real-site.dev');
});

test('skips localhost URLs', () => {
  const content = 'Dev server at http://localhost:3000';
  const results = extractUrls(content, 'test.md');
  
  assert.strictEqual(results.length, 0);
});

test('skips example.com URLs', () => {
  const content = 'Example: https://example.com/path';
  const results = extractUrls(content, 'test.md');
  
  assert.strictEqual(results.length, 0);
});

test('handles multiple URLs per line', () => {
  const content = 'See [docs](https://docs.site.com) and [api](https://api.site.com)';
  const results = extractUrls(content, 'test.md');
  
  assert.strictEqual(results.length, 2);
});

test('extracts URLs from HTML attributes', () => {
  const content = '<a href="https://github.com/user/repo">Link</a>';
  const results = extractUrls(content, 'test.html');
  
  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].url, 'https://github.com/user/repo');
});

test('cleans trailing punctuation', () => {
  const content = 'Check https://site.com/path, and continue.';
  const results = extractUrls(content, 'test.md');
  
  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].url, 'https://site.com/path');
});
