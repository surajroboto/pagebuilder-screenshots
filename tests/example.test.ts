import type { ScreenshotConfig } from "../src/index";

/**
 * Integration-style tests that demonstrate usage patterns from example.ts
 * These tests verify that the API can be used as documented in the examples
 */

jest.mock("puppeteer");
jest.mock("@sanity/client");
jest.mock("node:fs");
jest.mock("../src/util", () => ({
	Logger: jest.fn().mockImplementation(() => ({
		info: jest.fn(),
		success: jest.fn(),
		warn: jest.fn(),
		error: jest.fn(),
	})),
	ensureDirectory: jest.fn(),
	convertToKebabCase: jest.fn((str: string) =>
		str
			.replace(/([a-z])([A-Z])/g, "$1-$2")
			.replace(/[\s_]+/g, "-")
			.toLowerCase(),
	),
}));

// Import after mocking
import { generateScreenshots } from "../src/index";

describe("Example usage patterns", () => {
	let mockBrowser: any;
	let mockPage: any;
	let mockClient: any;
	let mockElementHandle: any;

	beforeEach(() => {
		jest.clearAllMocks();

		mockElementHandle = {
			evaluate: jest.fn().mockResolvedValue("HeroSection"),
			screenshot: jest.fn(),
		};

		mockPage = {
			setViewport: jest.fn(),
			goto: jest.fn(),
			waitForSelector: jest.fn().mockResolvedValue(true),
			$$: jest.fn().mockResolvedValue([mockElementHandle]),
			screenshot: jest.fn(),
		};

		mockBrowser = {
			newPage: jest.fn().mockResolvedValue(mockPage),
			close: jest.fn(),
		};

		const puppeteer = require("puppeteer");
		puppeteer.default = { launch: jest.fn().mockResolvedValue(mockBrowser) };
		puppeteer.launch = jest.fn().mockResolvedValue(mockBrowser);

		mockClient = {
			fetch: jest.fn().mockResolvedValue(["HeroSection", "TextBlock"]),
		};

		const sanityClient = require("@sanity/client");
		sanityClient.createClient = jest.fn().mockReturnValue(mockClient);

		const fs = require("node:fs");
		fs.existsSync = jest.fn().mockReturnValue(false);
		fs.mkdirSync = jest.fn();
	});

	describe("Basic usage", () => {
		it("should work with minimal required configuration", async () => {
			const result = await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				skipConfirmation: true,
				captureAll: true,
			});

			expect(result).toBeTruthy();
			expect(mockClient.fetch).toHaveBeenCalled();
			expect(mockPage.goto).toHaveBeenCalledWith(
				"http://localhost:3000/",
				expect.any(Object),
			);
		});

		it("should work with specific block name", async () => {
			const result = await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				blockName: "HeroSection",
				skipConfirmation: true,
			});

			expect(result).toBeTruthy();
			expect(mockElementHandle.screenshot).toHaveBeenCalled();
		});
	});

	describe("Custom page and output directory", () => {
		it("should support custom page slug and output directory", async () => {
			await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				pageSlug: "/about",
				outputDir: "public/thumbnails",
				verbose: true,
				skipConfirmation: true,
			});

			expect(mockPage.goto).toHaveBeenCalledWith(
				"http://localhost:3000/about",
				expect.any(Object),
			);
		});
	});

	describe("Multiple pages automation", () => {
		it("should handle multiple page slugs sequentially", async () => {
			const pages = ["/", "/about", "/services"];

			for (const page of pages) {
				await generateScreenshots({
					projectId: "test-project",
					dataset: "production",
					token: "test-token",
					previewUrl: "http://localhost:3000",
					pageSlug: page,
					skipConfirmation: true,
					verbose: true,
				});
			}

			expect(mockPage.goto).toHaveBeenCalledTimes(pages.length);
			expect(mockPage.goto).toHaveBeenNthCalledWith(
				1,
				"http://localhost:3000/",
				expect.any(Object),
			);
			expect(mockPage.goto).toHaveBeenNthCalledWith(
				2,
				"http://localhost:3000/about",
				expect.any(Object),
			);
			expect(mockPage.goto).toHaveBeenNthCalledWith(
				3,
				"http://localhost:3000/services",
				expect.any(Object),
			);
		});
	});

	describe("High-quality screenshots with custom viewport", () => {
		it("should support custom viewport and quality settings", async () => {
			await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				viewportWidth: 2560,
				viewportHeight: 1440,
				quality: 95,
				timeout: 60000,
				skipConfirmation: true,
			});

			expect(mockPage.setViewport).toHaveBeenCalledWith({
				width: 2560,
				height: 1440,
			});
			expect(mockPage.goto).toHaveBeenCalledWith(
				expect.any(String),
				expect.objectContaining({
					timeout: 60000,
				}),
			);
		});
	});

	describe("Error handling", () => {
		it("should return null when page has no blocks", async () => {
			mockClient.fetch.mockResolvedValue([]);
			mockPage.$$.mockResolvedValue([]);

			const result = await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				pageSlug: "/might-not-exist",
				skipConfirmation: true,
				captureAll: true,
			});

			expect(result).toBeNull();
		});

		it("should throw on invalid configuration", async () => {
			await expect(
				generateScreenshots({
					projectId: "",
					dataset: "production",
					token: "test-token",
					previewUrl: "http://localhost:3000",
					skipConfirmation: true,
				}),
			).rejects.toThrow();
		});
	});

	describe("Build integration pattern", () => {
		it("should work with skipConfirmation for CI/CD", async () => {
			const result = await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				skipConfirmation: true,
				captureAll: true,
				verbose: true,
			});

			expect(result).toBeTruthy();
			// Should not prompt for confirmation
			expect(mockClient.fetch).toHaveBeenCalled();
		});

		it("should support localhost URLs for dev servers", async () => {
			await generateScreenshots({
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				previewUrl: "http://localhost:3000",
				skipConfirmation: true,
			});

			expect(mockPage.goto).toHaveBeenCalledWith(
				expect.stringContaining("localhost:3000"),
				expect.any(Object),
			);
		});
	});

	describe("Configuration options", () => {
		it("should accept all valid configuration options", () => {
			const config: ScreenshotConfig = {
				projectId: "test-project",
				dataset: "production",
				token: "test-token",
				apiVersion: "2024-02-13",
				previewUrl: "http://localhost:3000",
				pageSlug: "/",
				outputDir: "static/thumbnails",
				viewportWidth: 1920,
				viewportHeight: 1080,
				quality: 90,
				timeout: 30000,
				skipConfirmation: false,
				verbose: false,
			};

			expect(config).toBeDefined();
			expect(config.projectId).toBe("test-project");
		});

		it("should work with environment variables pattern", async () => {
			const config = {
				projectId: process.env.SANITY_STUDIO_PROJECT_ID || "test-project",
				dataset: process.env.SANITY_STUDIO_DATASET || "production",
				token: process.env.SANITY_API_TOKEN || "test-token",
				previewUrl:
					process.env.SANITY_STUDIO_PRESENTATION_URL ||
					"http://localhost:3000",
				skipConfirmation: true,
				captureAll: true,
			};

			const result = await generateScreenshots(config);
			expect(result).toBeTruthy();
		});
	});
});
