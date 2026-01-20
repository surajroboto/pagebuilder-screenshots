#!/usr/bin/env node

import "dotenv/config.js";
import { generateScreenshots, type ScreenshotConfig } from "./index";

interface CLIArgs {
  pageSlug?: string;
  outputDir?: string;
  verbose?: boolean;
  skipConfirmation?: boolean;
  help?: boolean;
}

function parseArgs(args: string[]): CLIArgs {
  const parsed: CLIArgs = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case "--page":
      case "-p":
        parsed.pageSlug = args[++i];
        break;
      case "--output":
      case "-o":
        parsed.outputDir = args[++i];
        break;
      case "--verbose":
      case "-v":
        parsed.verbose = true;
        break;
      case "--yes":
      case "-y":
        parsed.skipConfirmation = true;
        break;
      case "--help":
      case "-h":
        parsed.help = true;
        break;
    }
  }

  return parsed;
}

function printHelp(): void {
  console.log(`
Sanity Pagebuilder Screenshot Generator

Usage: sanity-screenshots [options]

Options:
  -p, --page <slug>       Page slug to capture (default: "/")
  -o, --output <dir>      Output directory (default: "static/thumbnails")
  -v, --verbose          Enable verbose logging
  -y, --yes              Skip confirmation prompts
  -h, --help             Show this help message

Environment Variables (required):
  SANITY_STUDIO_PROJECT_ID          Your Sanity project ID
  SANITY_STUDIO_DATASET             Your Sanity dataset name
  SANITY_API_TOKEN                  Your Sanity API token with read access
  SANITY_STUDIO_PRESENTATION_URL    URL where your site is running

Examples:
  # Generate screenshots for homepage
  sanity-screenshots

  # Generate for specific page
  sanity-screenshots --page /about

  # Custom output directory with verbose logging
  sanity-screenshots -o ./thumbnails -v

  # Skip confirmation prompts
  sanity-screenshots -y
`);
}

function validateEnvironment(): ScreenshotConfig {
  const projectId = process.env.SANITY_STUDIO_PROJECT_ID;
  const dataset = process.env.SANITY_STUDIO_DATASET;
  const token = process.env.SANITY_API_TOKEN;
  const previewUrl = process.env.SANITY_STUDIO_PRESENTATION_URL;

  const missing: string[] = [];

  if (!projectId) missing.push("SANITY_STUDIO_PROJECT_ID");
  if (!dataset) missing.push("SANITY_STUDIO_DATASET");
  if (!token) missing.push("SANITY_API_TOKEN");
  if (!previewUrl) missing.push("SANITY_STUDIO_PRESENTATION_URL");

  if (missing.length > 0) {
    console.error("❌ Missing required environment variables:");
    missing.forEach((varName) => {
      console.error(`   - ${varName}`);
    });
    console.error(
      "\nPlease set these in your .env file or environment."
    );
    process.exit(1);
  }

  return {
    projectId: projectId!,
    dataset: dataset!,
    token: token!,
    previewUrl: previewUrl!,
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    process.exit(0);
  }

  try {
    const envConfig = validateEnvironment();

    const config: ScreenshotConfig = {
      ...envConfig,
      pageSlug: args.pageSlug,
      outputDir: args.outputDir,
      verbose: args.verbose,
      skipConfirmation: args.skipConfirmation,
    };

    await generateScreenshots(config);
  } catch (error) {
    console.error("❌ Fatal error occurred:", error);
    process.exit(1);
  }
}

main();
