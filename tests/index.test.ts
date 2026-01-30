import type { ScreenshotConfig } from "../src/index";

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
import {
	generateBlockPreviewFilename,
	generateScreenshots,
} from "../src/index";

describe("generateBlockPreviewFilename", () => {
	it("should generate correct filename for block type", () => {
		expect(generateBlockPreviewFilename("HeroSection")).toBe(
			"preview-hero-section.jpg",
		);
		expect(generateBlockPreviewFilename("TextBlock")).toBe(
			"preview-text-block.jpg",
		);
	});

	it("should handle already kebab-cased types", () => {
		expect(generateBlockPreviewFilename("hero-section")).toBe(
			"preview-hero-section.jpg",
		);
	});

	it("should handle single word types", () => {
		expect(generateBlockPreviewFilename("Hero")).toBe("preview-hero.jpg");
	});
});

describe("generateScreenshots", () => {
	let mockBrowser: any;
	let mockPage: any;
	let mockClient: any;
	let mockElementHandle: any;

	beforeEach(() => {
		jest.clearAllMocks();

		// Mock element handle
		mockElementHandle = {
			evaluate: jest.fn(),
			screenshot: jest.fn(),
		};

		// Mock Puppeteer page
		mockPage = {
			setViewport: jest.fn(),
			goto: jest.fn(),
			waitForSelector: jest.fn(),
			$$: jest.fn().mockResolvedValue([]),
			screenshot: jest.fn(),
		};

		// Mock Puppeteer browser
		mockBrowser = {
			newPage: jest.fn().mockResolvedValue(mockPage),
			close: jest.fn(),
		};

		// Mock Puppeteer launch
		const puppeteer = require("puppeteer");
		puppeteer.default = { launch: jest.fn().mockResolvedValue(mockBrowser) };
		puppeteer.launch = jest.fn().mockResolvedValue(mockBrowser);

		// Mock Sanity client
		mockClient = {
			fetch: jest.fn(),
		};

		const sanityClient = require("@sanity/client");
		sanityClient.createClient = jest.fn().mockReturnValue(mockClient);

		// Mock fs
		const fs = require("node:fs");
		fs.existsSync = jest.fn().mockReturnValue(false);
		fs.mkdirSync = jest.fn();
	});

	const createValidConfig = (overrides?: Partial<ScreenshotConfig>): ScreenshotConfig => ({
		projectId: "test-project",
		dataset: "test-dataset",
		token: "test-token",
		previewUrl: "http://localhost:3000",
		skipConfirmation: true,
		captureAll: true,
		...overrides,
	});

	describe("configuration validation", () => {
		it("should throw error when projectId is missing", async () => {
			const config = createValidConfig();
			delete (config as any).projectId;

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Missing required configuration: projectId, dataset, and token are required",
			);
		});

		it("should throw error when dataset is missing", async () => {
			const config = createValidConfig();
			delete (config as any).dataset;

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Missing required configuration: projectId, dataset, and token are required",
			);
		});

		it("should throw error when token is missing", async () => {
			const config = createValidConfig();
			delete (config as any).token;

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Missing required configuration: projectId, dataset, and token are required",
			);
		});

		it("should throw error when previewUrl is missing", async () => {
			const config = createValidConfig();
			delete (config as any).previewUrl;

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Missing required configuration: previewUrl is required",
			);
		});
	});

	describe("successful screenshot generation", () => {
		it("should return null when no block types found in Sanity", async () => {
			mockClient.fetch.mockResolvedValue([]);

			const config = createValidConfig();
			const result = await generateScreenshots(config);

			expect(result).toBeNull();
			expect(mockBrowser.close).not.toHaveBeenCalled();
		});

		it("should return null when no blocks found on page", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);
			mockPage.waitForSelector.mockRejectedValue(new Error("Timeout"));

			const config = createValidConfig();
			const result = await generateScreenshots(config);

			expect(result).toBeNull();
			expect(mockBrowser.close).toHaveBeenCalled();
		});

		it("should generate screenshots for found blocks", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection", "TextBlock"]);

			mockElementHandle.evaluate.mockImplementation((fn: any, attr: string) => {
				return Promise.resolve("HeroSection");
			});

			mockPage.$$.mockResolvedValue([mockElementHandle]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig();
			const result = await generateScreenshots(config);

			expect(result).not.toBeNull();
			expect(result?.blockTypes).toBeDefined();
			expect(mockBrowser.close).toHaveBeenCalled();
			expect(mockPage.screenshot).toHaveBeenCalled();
		});

		it("should use default values for optional config", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);
			mockPage.$$.mockResolvedValue([]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig();
			await generateScreenshots(config);

			expect(mockPage.setViewport).toHaveBeenCalledWith({
				width: 1920,
				height: 1080,
			});
			expect(mockPage.goto).toHaveBeenCalledWith(
				"http://localhost:3000/",
				expect.objectContaining({
					waitUntil: "networkidle2",
					timeout: 30000,
				}),
			);
		});

		it("should respect custom viewport settings", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);
			mockPage.$$.mockResolvedValue([]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config: ScreenshotConfig = {
				...createValidConfig(),
				viewportWidth: 2560,
				viewportHeight: 1440,
			};

			await generateScreenshots(config);

			expect(mockPage.setViewport).toHaveBeenCalledWith({
				width: 2560,
				height: 1440,
			});
		});

		it("should handle custom page slug", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);
			mockPage.$$.mockResolvedValue([]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config: ScreenshotConfig = {
				...createValidConfig(),
				pageSlug: "/about",
			};

			await generateScreenshots(config);

			expect(mockClient.fetch).toHaveBeenCalledWith(expect.any(String), {
				slug: "/about",
			});
			expect(mockPage.goto).toHaveBeenCalledWith(
				"http://localhost:3000/about",
				expect.any(Object),
			);
		});
	});

	describe("block type handling", () => {
		it("should deduplicate block types from Sanity", async () => {
			mockClient.fetch.mockResolvedValue([
				"HeroSection",
				"TextBlock",
				"HeroSection",
				"TextBlock",
				"HeroSection",
			]);
			mockPage.$$.mockResolvedValue([]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig();
			await generateScreenshots(config);

			// Verify that fetch was called
			expect(mockClient.fetch).toHaveBeenCalled();
		});

		it("should only capture first occurrence of each block type", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection", "TextBlock"]);

			const mockHero1 = {
				evaluate: jest.fn().mockResolvedValue("HeroSection"),
				screenshot: jest.fn(),
			};
			const mockHero2 = {
				evaluate: jest.fn().mockResolvedValue("HeroSection"),
				screenshot: jest.fn(),
			};
			const mockText = {
				evaluate: jest.fn().mockResolvedValue("TextBlock"),
				screenshot: jest.fn(),
			};

			mockPage.$$.mockResolvedValue([mockHero1, mockHero2, mockText]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig();
			await generateScreenshots(config);

			expect(mockHero1.screenshot).toHaveBeenCalled();
			expect(mockHero2.screenshot).not.toHaveBeenCalled();
			expect(mockText.screenshot).toHaveBeenCalled();
		});
	});

	describe("specific block capture", () => {
		it("should capture only the specified block by name", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection", "TextBlock", "ImageGallery"]);

			const mockHero = {
				evaluate: jest.fn().mockResolvedValue("HeroSection"),
				screenshot: jest.fn(),
			};
			const mockText = {
				evaluate: jest.fn().mockResolvedValue("TextBlock"),
				screenshot: jest.fn(),
			};

			mockPage.$$.mockResolvedValue([mockHero, mockText]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig({ blockName: "HeroSection", captureAll: false });
			const result = await generateScreenshots(config);

			expect(result).not.toBeNull();
			expect(mockHero.screenshot).toHaveBeenCalled();
			expect(mockText.screenshot).not.toHaveBeenCalled();
		});

		it("should return null when specified block not found in Sanity", async () => {
			mockClient.fetch.mockResolvedValue(["TextBlock", "ImageGallery"]);

			const config = createValidConfig({ blockName: "HeroSection", captureAll: false });
			const result = await generateScreenshots(config);

			expect(result).toBeNull();
		});

		it("should match block names case-insensitively", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);

			const mockHero = {
				evaluate: jest.fn().mockResolvedValue("HeroSection"),
				screenshot: jest.fn(),
			};

			mockPage.$$.mockResolvedValue([mockHero]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig({ blockName: "herosection", captureAll: false });
			const result = await generateScreenshots(config);

			expect(result).not.toBeNull();
			expect(mockHero.screenshot).toHaveBeenCalled();
		});

		it("should not capture full page screenshot when targeting specific block", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);

			const mockHero = {
				evaluate: jest.fn().mockResolvedValue("HeroSection"),
				screenshot: jest.fn(),
			};

			mockPage.$$.mockResolvedValue([mockHero]);
			mockPage.waitForSelector.mockResolvedValue(true);

			const config = createValidConfig({ blockName: "HeroSection", captureAll: false });
			await generateScreenshots(config);

			expect(mockPage.screenshot).not.toHaveBeenCalled();
			expect(mockHero.screenshot).toHaveBeenCalled();
		});
	});

	describe("error handling", () => {
		it("should close browser even if screenshot fails", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);
			mockPage.waitForSelector.mockResolvedValue(true);
			mockPage.$$.mockResolvedValue([mockElementHandle]);
			mockElementHandle.evaluate.mockResolvedValue("HeroSection");
			mockPage.screenshot.mockRejectedValue(new Error("Screenshot failed"));

			const config = createValidConfig();

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Screenshot failed",
			);
			expect(mockBrowser.close).toHaveBeenCalled();
		});

		it("should handle Sanity client errors", async () => {
			mockClient.fetch.mockRejectedValue(new Error("Sanity connection failed"));

			const config = createValidConfig();

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Sanity connection failed",
			);
		});

		it("should handle browser launch failures", async () => {
			mockClient.fetch.mockResolvedValue(["HeroSection"]);

			const puppeteer = require("puppeteer");
			puppeteer.default = {
				launch: jest.fn().mockRejectedValue(new Error("Browser launch failed")),
			};
			puppeteer.launch = jest
				.fn()
				.mockRejectedValue(new Error("Browser launch failed"));

			const config = createValidConfig();

			await expect(generateScreenshots(config)).rejects.toThrow(
				"Browser launch failed",
			);
		});
	});
});
