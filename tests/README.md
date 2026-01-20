# Test Suite

This directory contains comprehensive tests for the Sanity Pagebuilder Screenshots package.

## Test Structure

### `util.test.ts`
Tests for utility functions:
- `convertToKebabCase()` - String conversion utility
- `ensureDirectory()` - Directory creation utility  
- `Logger` - Logging functionality with verbose mode

### `index.test.ts`
Core functionality tests:
- Configuration validation
- Screenshot generation flow
- Block type handling and deduplication
- Error handling scenarios
- Browser and Sanity client integration
- Custom viewport and quality settings

### `example.test.ts`
Integration-style tests demonstrating real-world usage patterns:
- Basic usage with minimal configuration
- Custom page slugs and output directories
- Multiple pages automation
- High-quality screenshots with custom viewports
- Error handling patterns
- Build integration (CI/CD) patterns
- Environment variable usage

## Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with coverage
pnpm test:coverage
```

## Test Coverage

The test suite aims for high coverage of:
- ✅ Configuration validation
- ✅ Utility functions
- ✅ Error handling
- ✅ Browser automation
- ✅ Sanity CMS integration
- ✅ File system operations
- ✅ Screenshot generation workflow

## Mocking Strategy

Tests use Jest mocks for external dependencies:
- `puppeteer` - Browser automation
- `@sanity/client` - CMS data fetching
- `node:fs` - File system operations
- `util` module - Logging and utilities

This allows tests to run quickly without requiring:
- A real browser
- Network connections
- File system writes
- Sanity CMS credentials

## Adding New Tests

When adding new functionality:
1. Add unit tests in the appropriate test file
2. Add integration examples to `example.test.ts` if it's a new usage pattern
3. Ensure error cases are tested
4. Update this README if adding new test files
