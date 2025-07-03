// @ts-check
const fs = require('fs/promises');
const path = require('path');

/**
 * Extracts image URLs from cleaned.css, filters by file existence and ignore list
 * @param {string} baseDir - Path to the extracted directory
 * @param {string[]} ignoreList - Folder/file names to ignore
 * @returns {Promise<string[]>}
 */
async function extractCssImageUrls(baseDir, ignoreList = []) {
    const cleanedCssPath = path.join(baseDir, 'cleaned.css');
    const foundUrls = new Set();

    try {
        await fs.access(cleanedCssPath);
    } catch {
        // cleaned.css not found — return empty
        return [];
    }

    const cssContent = await fs.readFile(cleanedCssPath, 'utf-8');
    const matches = [...cssContent.matchAll(/url\((['"]?)([^'")]+)\1\)/g)];

    for (const [, , rawUrl] of matches) {
        if (
            rawUrl.startsWith('data:') ||
            rawUrl.startsWith('http') ||
            rawUrl.includes('#')
        ) {
            continue;
        }

        const relativePath = decodeURIComponent(rawUrl.split('?')[0]);
        const resolvedPath = path.resolve(baseDir, relativePath);
        const relativeToBase = path
            .relative(baseDir, resolvedPath);

        const topFolder = relativeToBase.split('/')[0];
        if (ignoreList.includes(topFolder)) continue;

        try {
            await fs.access(resolvedPath);
            foundUrls.add(relativeToBase);
        } catch {
            // File doesn't exist — skip
        }
    }

    return [...foundUrls];
}

module.exports = { extractCssImageUrls };
