#!/usr/bin/env node

import "dotenv/config.js";
import { generateScreenshots, type ScreenshotConfig } from "./index";

interface CLIArgs {
  blockName?: string;
  pageSlug?: string;
  outputDir?: string;
  verbose?: boolean;
  skipConfirmation?: boolean;
  all?: boolean;
  help?: boolean;
}

function parseArgs(args: string[]): CLIArgs {
  const parsed: CLIArgs = {};
  const positionalArgs: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case "--block":
      case "-b":
        parsed.blockName = args[++i];
        break;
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
      case "--all":
      case "-a":
        parsed.all = true;
        break;
      case "--help":
      case "-h":
        parsed.help = true;
        break;
      default:
        // Collect positional arguments (not starting with -)
        if (!arg.startsWith("-")) {
          positionalArgs.push(arg);
        }
        break;
    }
  }

  // First positional argument is the block name (if not using --block flag)
  if (positionalArgs.length > 0 && !parsed.blockName) {
    parsed.blockName = positionalArgs[0];
  }

  return parsed;
}

function printHelp(): void {
  console.log(`
Sanity Pagebuilder Screenshot Generator

Usage: sanity-screenshots [block-name] [options]

Arguments:
  block-name              Name of the block to capture (e.g., "hero", "contentSection")

Options:
  -b, --block <name>      Block name to capture (alternative to positional argument)
  -a, --all               Capture all blocks on the page
  -p, --page <slug>       Page slug to capture (default: "/")
  -o, --output <dir>      Output directory (default: "static/thumbnails")
  -v, --verbose           Enable verbose logging
  -y, --yes               Skip confirmation prompts
  -h, --help              Show this help message

Environment Variables (required):
  SANITY_STUDIO_PROJECT_ID          Your Sanity project ID
  SANITY_STUDIO_DATASET             Your Sanity dataset name
  SANITY_API_TOKEN                  Your Sanity API token with read access
  SANITY_STUDIO_PRESENTATION_URL    URL where your site is running

Examples:
  # Capture a specific block by name
  sanity-screenshots hero
  sanity-screenshots --block hero

  # Capture all blocks on homepage
  sanity-screenshots --all

  # Capture specific block from a specific page
  sanity-screenshots hero --page /about

  # Capture all blocks with custom output directory
  sanity-screenshots --all -o ./thumbnails -v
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

  // Validate: either block name or --all flag must be provided
  if (!args.blockName && !args.all) {
    console.error("❌ Error: Please specify a block name or use --all flag\n");
    console.error("Usage:");
    console.error("  sanity-screenshots <block-name>    Capture a specific block");
    console.error("  sanity-screenshots --all           Capture all blocks\n");
    console.error("Run 'sanity-screenshots --help' for more information.");
    process.exit(1);
  }

  try {
    const envConfig = validateEnvironment();

    const config: ScreenshotConfig = {
      ...envConfig,
      blockName: args.blockName,
      captureAll: args.all,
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
