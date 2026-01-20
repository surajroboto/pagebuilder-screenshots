import { existsSync, mkdirSync } from "node:fs";

export class Logger {
    constructor(private verbose: boolean = false) {}
  
    info(message: string, ...args: unknown[]) {
      if (this.verbose) {
        console.log(`ℹ️  ${message}`, ...args);
      }
    }
  
    warn(message: string, ...args: unknown[]) {
      console.warn(`⚠️  ${message}`, ...args);
    }
  
    error(message: string, ...args: unknown[]) {
      console.error(`❌ ${message}`, ...args);
    }
  
    success(message: string, ...args: unknown[]) {
      console.log(`✅ ${message}`, ...args);
    }
  }
  


export function convertToKebabCase(str: string): string {
	return str
		.replace(/([a-z])([A-Z])/g, "$1-$2")
		.replace(/[\s_]+/g, "-")
		.toLowerCase();
}
export function ensureDirectory(dir: string, logger: Logger): void {
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
		logger.info(`Created directory: ${dir}`);
	}
}
