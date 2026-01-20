import { existsSync } from "node:fs";
import { join } from "node:path";
import * as readline from "node:readline";
import { createClient, type SanityClient } from "@sanity/client";
import type { Browser, ElementHandle, Page } from "puppeteer";
import puppeteer from "puppeteer";
import { convertToKebabCase, ensureDirectory, Logger } from "./util";

export interface ScreenshotConfig {
  projectId: string;
  dataset: string;
  token: string;
  apiVersion?: string;

  previewUrl: string;
  pageSlug?: string;
  outputDir?: string;

  viewportWidth?: number;
  viewportHeight?: number;

  quality?: number;
  timeout?: number;

  skipConfirmation?: boolean;
  verbose?: boolean;
}

interface BlockScreenshotInfo {
  type: string;
  handle: ElementHandle;
  isFirstOfType: boolean;
}

export interface ScreenshotResult {
  fullPagePath: string;
  blockPreviewPaths: string[];
  blockTypes: string[];
}

const DEFAULT_CONFIG = {
  pageSlug: "/",
  outputDir: "static/thumbnails",
  viewportWidth: 1920,
  viewportHeight: 1080,
  quality: 90,
  timeout: 30000,
  apiVersion: "2024-02-13",
  skipConfirmation: false,
  verbose: false,
};

const BLOCK_SELECTORS = {
  element: "[data-block-type]",
  typeAttribute: "data-block-type",
} as const;

const PAGEBUILDER_BLOCK_TYPES_QUERY = `*[defined(slug.current) && slug.current == $slug][0].pageBuilder[]._type`;




function generateBlockPreviewFilename(blockType: string): string {
  const kebabCaseType = convertToKebabCase(blockType);
  return `preview-${kebabCaseType}.jpg`;
}

function generateScreenshotFilename(
  slug: string,
  prefix = "page"
): string {
  const sanitizedSlug =
    slug === "/"
      ? "home"
      : slug.replace(/^\//, "").replace(/\//g, "_");
  return `${prefix}_${sanitizedSlug}.png`;
}

async function promptUserConfirmation(
  message: string
): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(`${message} (y/n): `, (answer) => {
      rl.close();
      resolve(
        answer.toLowerCase() === "y" || answer.toLowerCase() === "yes"
      );
    });
  });
}

async function checkExistingFilesAndPrompt(
  blockTypes: string[],
  outputDir: string,
  skipConfirmation: boolean,
  logger: Logger
): Promise<boolean> {
  if (skipConfirmation) return true;

  const existingFiles = blockTypes.filter((type) => {
    const filename = generateBlockPreviewFilename(type);
    const filepath = join(outputDir, filename);
    return existsSync(filepath);
  });

  if (existingFiles.length === 0) {
    logger.info("No existing preview files found");
    return true;
  }

  logger.warn(
    `Found ${existingFiles.length} existing preview file(s):`
  );
  for (const type of existingFiles) {
    logger.warn(`  - ${generateBlockPreviewFilename(type)}`);
  }

  return await promptUserConfirmation(
    "\nDo you want to replace the existing files?"
  );
}

function createSanityClient(config: ScreenshotConfig): SanityClient {
  return createClient({
    projectId: config.projectId,
    dataset: config.dataset,
    useCdn: false,
    apiVersion: config.apiVersion || DEFAULT_CONFIG.apiVersion,
    token: config.token,
  });
}

async function fetchPageBuilderBlockTypes(
  client: SanityClient,
  slug: string,
  logger: Logger
): Promise<string[]> {
  logger.info(`Fetching page builder blocks for slug: ${slug}`);

  const blockTypes = await client.fetch<string[]>(
    PAGEBUILDER_BLOCK_TYPES_QUERY,
    { slug }
  );

  const uniqueBlockTypes = new Set(blockTypes);
  const result = Array.from(uniqueBlockTypes);

  logger.info(
    `Found ${result.length} unique block types: ${result.join(", ")}`
  );
  return result;
}

async function createConfiguredPage(
  browser: Browser,
  config: ScreenshotConfig
): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({
    width: config.viewportWidth || DEFAULT_CONFIG.viewportWidth,
    height: config.viewportHeight || DEFAULT_CONFIG.viewportHeight,
  });
  return page;
}

async function navigateToPage(
  page: Page,
  baseUrl: string,
  slug: string,
  timeout: number,
  logger: Logger
): Promise<boolean> {
  const fullUrl = `${baseUrl}${slug}`;

  logger.info(`Navigating to: ${fullUrl}`);
  await page.goto(fullUrl, {
    waitUntil: "networkidle2",
    timeout,
  });

  try {
    await page.waitForSelector(BLOCK_SELECTORS.element, {
      timeout: 10000,
    });
    logger.info("Page loaded and blocks detected");
    return true;
  } catch (error) {
    logger.warn(`No blocks found on page ${slug} within timeout`);
    return false;
  }
}

async function captureBlockPreviewScreenshots(
  page: Page,
  outputDir: string,
  quality: number,
  logger: Logger
): Promise<string[]> {
  const blockHandles = await page.$$(BLOCK_SELECTORS.element);
  logger.info(`Found ${blockHandles.length} block elements on page`);

  const seenTypes = new Set<string>();
  const blockInfos: BlockScreenshotInfo[] = [];

  for (const handle of blockHandles) {
    const blockType = await handle.evaluate(
      (node, attributeName) => node.getAttribute(attributeName),
      BLOCK_SELECTORS.typeAttribute
    );

    if (!blockType) continue;

    const isFirstOfType = !seenTypes.has(blockType);
    if (isFirstOfType) {
      seenTypes.add(blockType);
      blockInfos.push({ type: blockType, handle, isFirstOfType });
    }
  }

  logger.info(
    `Capturing preview for ${blockInfos.length} unique block types...`
  );
  const screenshotPaths: string[] = [];

  for (const blockInfo of blockInfos) {
    const filename = generateBlockPreviewFilename(blockInfo.type);
    const filepath = join(outputDir, filename);

    await blockInfo.handle.screenshot({
      path: filepath,
      type: "jpeg",
      quality,
    });

    screenshotPaths.push(filepath);
    logger.info(`  ✓ ${filename}`);
  }

  return screenshotPaths;
}

async function capturePageScreenshots(
  config: ScreenshotConfig,
  logger: Logger
): Promise<ScreenshotResult | null> {
  const pageSlug = config.pageSlug || DEFAULT_CONFIG.pageSlug;
  const outputDir = config.outputDir || DEFAULT_CONFIG.outputDir;
  const quality = config.quality || DEFAULT_CONFIG.quality;
  const timeout = config.timeout || DEFAULT_CONFIG.timeout;

  logger.info("Launching browser...");
  const browser = await puppeteer.launch({ headless: true });

  try {
    const page = await createConfiguredPage(browser, config);
    const hasBlocks = await navigateToPage(
      page,
      config.previewUrl,
      pageSlug,
      timeout,
      logger
    );

    if (!hasBlocks) {
      logger.warn(
        `Skipping screenshot capture for ${pageSlug} - no blocks found`
      );
      return null;
    }

    const fullPagePath = join(
      outputDir,
      generateScreenshotFilename(pageSlug, "fullpage")
    );
    logger.info(`Capturing full page screenshot: ${fullPagePath}`);
    await page.screenshot({
      path: fullPagePath,
      fullPage: true,
    });

    const blockPreviewPaths = await captureBlockPreviewScreenshots(
      page,
      outputDir,
      quality,
      logger
    );

    // Get block types from the paths
    const blockTypes = blockPreviewPaths.map((path) => {
      const filename = path.split("/").pop() || "";
      return filename.replace("preview-", "").replace(".jpg", "");
    });

    return { fullPagePath, blockPreviewPaths, blockTypes };
  } finally {
    await browser.close();
    logger.info("Browser closed");
  }
}

/**
 * Generate screenshots for Sanity pagebuilder blocks
 * @param config - Configuration object for screenshot generation
 * @returns Screenshot result or null if no blocks found
 */
export async function generateScreenshots(
  config: ScreenshotConfig
): Promise<ScreenshotResult | null> {
  const logger = new Logger(config.verbose);
  const outputDir = config.outputDir || DEFAULT_CONFIG.outputDir;
  const pageSlug = config.pageSlug || DEFAULT_CONFIG.pageSlug;

  logger.info(`Starting screenshot capture for page: ${pageSlug}`);

  // Validate configuration
  if (!config.projectId || !config.dataset || !config.token) {
    throw new Error(
      "Missing required configuration: projectId, dataset, and token are required"
    );
  }

  if (!config.previewUrl) {
    throw new Error(
      "Missing required configuration: previewUrl is required"
    );
  }

  // Create Sanity client and fetch block types
  const client = createSanityClient(config);
  const blockTypes = await fetchPageBuilderBlockTypes(
    client,
    pageSlug,
    logger
  );

  if (blockTypes.length === 0) {
    logger.warn(
      `No block types found in Sanity for page: ${pageSlug}`
    );
    logger.info(
      "Screenshot capture skipped - page has no pagebuilder blocks"
    );
    return null;
  }

  // Ensure output directory exists
  ensureDirectory(outputDir, logger);

  // Check for existing files
  const shouldProceed = await checkExistingFilesAndPrompt(
    blockTypes,
    outputDir,
    config.skipConfirmation || false,
    logger
  );

  if (!shouldProceed) {
    logger.info("Screenshot capture cancelled by user");
    return null;
  }

  // Capture screenshots
  const result = await capturePageScreenshots(config, logger);

  if (!result) {
    logger.warn(
      "Screenshot capture completed with no blocks captured"
    );
    return null;
  }

  logger.success("\nScreenshot capture completed successfully");
  logger.info(`📍 Page slug: ${pageSlug}`);
  logger.info(`📄 Full page: ${result.fullPagePath}`);
  logger.info(
    `🎨 Block previews: ${result.blockPreviewPaths.length} files`
  );
  logger.info(`📁 Preview location: ${outputDir}/`);

  return result;
}

// Export utilities
export { convertToKebabCase, generateBlockPreviewFilename };

// Export types
export type { SanityClient };
