// @ts-check
const fs = require('fs/promises');
const path = require('path');
const logger = require('./logger');

/** Spyware detection patterns */
const SPY_PATTERNS = {
    eval: /\beval\s*\(/,
    atob: /\batob\s*\(/,
    iframe: /<iframe[^>]*>/i,
    functionCtor: /\bnew\s+Function\s*\(/,
    setTimeoutString: /\bsetTimeout\s*\(\s*["'`]/,
    hexEscape: /\\x[0-9a-fA-F]{2}(\\x[0-9a-fA-F]{2}){3,}/, // 4 or more hex escapes
};

/** Extensions to scan */
const TARGET_EXTENSIONS = ['.html', '.svg', '.css', '.js'];

/**
 * Recursively scans files for potential spyware and logs findings
 * @param {string} baseDir
 * @returns {Promise<void>}
 */
async function scanSpyScripts(baseDir) {
    /** @type {string[]} */
    const filesToScan = [];

    async function walk(dir) {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                await walk(fullPath);
            } else if (TARGET_EXTENSIONS.includes(path.extname(entry.name))) {
                filesToScan.push(fullPath);
            }
        }
    }

    await walk(baseDir);

    for (const filePath of filesToScan) {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');

            lines.forEach((line, index) => {
                for (const [label, pattern] of Object.entries(SPY_PATTERNS)) {
                    if (pattern.test(line)) {
                        logger.error(
                            `[SPY DETECTED] Pattern "${label}" in ${filePath}:${index + 1}\n    → ${line.trim()}`,
                        );
                    }
                }
            });
        } catch (err) {
            logger.error(
                `[SPY ERROR] Could not read ${filePath}: ${err.message}`,
            );
        }
    }
}

module.exports = { scanSpyScripts };