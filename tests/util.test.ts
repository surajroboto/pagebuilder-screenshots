import { existsSync, mkdirSync } from "node:fs";
import { convertToKebabCase, ensureDirectory, Logger } from "../src/util";

jest.mock("node:fs");

describe("convertToKebabCase", () => {
	it("should convert PascalCase to kebab-case", () => {
		expect(convertToKebabCase("HeroSection")).toBe("hero-section");
		expect(convertToKebabCase("TextBlock")).toBe("text-block");
	});

	it("should convert camelCase to kebab-case", () => {
		expect(convertToKebabCase("heroSection")).toBe("hero-section");
		expect(convertToKebabCase("textBlock")).toBe("text-block");
	});

	it("should handle single words", () => {
		expect(convertToKebabCase("Hero")).toBe("hero");
		expect(convertToKebabCase("hero")).toBe("hero");
	});

	it("should handle already kebab-cased strings", () => {
		expect(convertToKebabCase("hero-section")).toBe("hero-section");
	});

	it("should handle multiple consecutive capitals", () => {
		expect(convertToKebabCase("HTMLParser")).toBe("htmlparser");
		expect(convertToKebabCase("XMLHTTPRequest")).toBe("xmlhttprequest");
	});

	it("should handle empty strings", () => {
		expect(convertToKebabCase("")).toBe("");
	});

  it("should handle strings with numbers", () => {
    expect(convertToKebabCase("Hero2Section")).toBe("hero2section");
    expect(convertToKebabCase("section123")).toBe("section123");
  });
});

describe("ensureDirectory", () => {
	const mockExistsSync = existsSync as jest.MockedFunction<typeof existsSync>;
	const mockMkdirSync = mkdirSync as jest.MockedFunction<typeof mkdirSync>;
	let consoleLogSpy: jest.SpyInstance;

	beforeEach(() => {
		jest.clearAllMocks();
		consoleLogSpy = jest.spyOn(console, "log").mockImplementation();
	});

	afterEach(() => {
		consoleLogSpy.mockRestore();
	});

	it("should create directory if it does not exist", () => {
		mockExistsSync.mockReturnValue(false);
		const logger = new Logger(false);

		ensureDirectory("/test/path", logger);

		expect(mockExistsSync).toHaveBeenCalledWith("/test/path");
		expect(mockMkdirSync).toHaveBeenCalledWith("/test/path", {
			recursive: true,
		});
	});

	it("should not create directory if it already exists", () => {
		mockExistsSync.mockReturnValue(true);
		const logger = new Logger(false);

		ensureDirectory("/test/path", logger);

		expect(mockExistsSync).toHaveBeenCalledWith("/test/path");
		expect(mockMkdirSync).not.toHaveBeenCalled();
	});

	it("should log directory creation when verbose is true", () => {
		mockExistsSync.mockReturnValue(false);
		const logger = new Logger(true);

		ensureDirectory("/test/path", logger);

		expect(consoleLogSpy).toHaveBeenCalled();
	});
});

describe("Logger", () => {
  let consoleLogSpy: jest.SpyInstance;
  let consoleWarnSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleLogSpy = jest.spyOn(console, "log").mockImplementation();
    consoleWarnSpy = jest.spyOn(console, "warn").mockImplementation();
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe("verbose mode enabled", () => {
    it("should log info messages", () => {
      const logger = new Logger(true);
      logger.info("Test message");
      expect(consoleLogSpy).toHaveBeenCalledWith("ℹ️  Test message");
    });

    it("should log success messages", () => {
      const logger = new Logger(true);
      logger.success("Test success");
      expect(consoleLogSpy).toHaveBeenCalledWith("✅ Test success");
    });

    it("should log warning messages", () => {
      const logger = new Logger(true);
      logger.warn("Test warning");
      expect(consoleWarnSpy).toHaveBeenCalledWith("⚠️  Test warning");
    });

    it("should log error messages", () => {
      const logger = new Logger(true);
      logger.error("Test error");
      expect(consoleErrorSpy).toHaveBeenCalledWith("❌ Test error");
    });
  });

  describe("verbose mode disabled", () => {
    it("should not log info messages", () => {
      const logger = new Logger(false);
      logger.info("Test message");
      expect(consoleLogSpy).not.toHaveBeenCalled();
    });

    it("should log success messages", () => {
      const logger = new Logger(false);
      logger.success("Test success");
      expect(consoleLogSpy).toHaveBeenCalledWith("✅ Test success");
    });

    it("should log warning messages", () => {
      const logger = new Logger(false);
      logger.warn("Test warning");
      expect(consoleWarnSpy).toHaveBeenCalledWith("⚠️  Test warning");
    });

    it("should log error messages", () => {
      const logger = new Logger(false);
      logger.error("Test error");
      expect(consoleErrorSpy).toHaveBeenCalledWith("❌ Test error");
    });
  });
});
