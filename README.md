# link-patrol

Validate external links in documentation and code. Find broken links, detect redirects, and keep your references fresh.

Perfect for CI pipelines, documentation maintenance, and keeping your project's external references healthy.

## Features

- Scans Markdown, code comments, HTML, and config files for URLs
- Validates link availability with smart HEAD/GET fallback
- Detects redirects and flags them as warnings
- Concurrent checking with configurable parallelism
- Multiple output formats: console, JSON, markdown
- Filters out localhost, example.com, and other test URLs
- CI-friendly with proper exit codes

## Installation

```bash
npm install -g link-patrol
```

Or run directly with npx:

```bash
npx link-patrol
```

## Usage

### Basic Scan

Scan current directory:

```bash
link-patrol
```

Scan specific files or directories:

```bash
link-patrol README.md docs/
```

### Options

```
-c, --concurrency <number>  Concurrent requests (default: 5)
-t, --timeout <ms>          Request timeout in ms (default: 10000)
--include <patterns...>     File patterns to include
--exclude <patterns...>     File patterns to exclude
--check-content             Hash content for drift detection
-v, --verbose               Show detailed output
--show-ok                   Show OK links in output
-o, --output <file>         Write report to file
--format <type>             Report format: console, json, markdown
--fail-on-broken            Exit with code 1 if broken links found (default)
--no-fail-on-broken         Do not fail on broken links
```

### Examples

Scan with increased concurrency:

```bash
link-patrol --concurrency 10
```

Output JSON report to file:

```bash
link-patrol --format json -o link-report.json
```

Scan only Markdown files:

```bash
link-patrol --include "**/*.md"
```

Exclude test directories:

```bash
link-patrol --exclude "test/**" --exclude "fixtures/**"
```

CI pipeline usage:

```bash
link-patrol --format json -o report.json || echo "Broken links found!"
```

### Output Example

```
Link Patrol Report
Scanned 47 links

Summary:
  42 OK
  3 Warnings
  2 Broken

Broken Links:
  x https://old-api.example.com/v1/docs
    File: README.md:45
    Status: 404 Not Found
    Context: "See the [API documentation](https://old-api.example.com/v1/docs)..."

  x https://example.org/deprecated-package
    File: docs/migration.md:12
    Error: DNS Error (ENOTFOUND)

Warnings:
  -> https://example.com/old-path
    File: CONTRIBUTING.md:23
    Redirects to: https://example.com/new-path

Found 2 broken link(s). Fix these before shipping!
```

## Supported File Types

link-patrol scans the following file types:

- Documentation: `.md`, `.markdown`, `.mdx`, `.txt`, `.rst`
- JavaScript/TypeScript: `.js`, `.jsx`, `.ts`, `.tsx`
- Python: `.py`
- Ruby: `.rb`
- Go: `.go`
- Rust: `.rs`
- Web: `.html`, `.htm`, `.vue`, `.svelte`
- Config: `.json`, `.yaml`, `.yml`, `.toml`

## CI Integration

### GitHub Actions

```yaml
- name: Check Links
  run: npx link-patrol --format json -o link-report.json
  continue-on-error: true

- name: Upload Report
  uses: actions/upload-artifact@v4
  with:
    name: link-report
    path: link-report.json
```

### Pre-commit Hook

```bash
#!/bin/sh
npx link-patrol docs/ README.md
```

## Filtered URLs

The following URL patterns are automatically skipped:

- localhost and 127.0.0.1
- example.com and example.org
- Placeholder URLs (your-domain.com, etc.)
- Schema URLs (schema.org, w3.org specifications)

## Exit Codes

- `0` - All links valid (or only warnings)
- `1` - Broken links found (with --fail-on-broken)

## License

MIT
