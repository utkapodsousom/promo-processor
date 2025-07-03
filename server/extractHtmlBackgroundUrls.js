// @ts-check
const fs = require('fs/promises');
const path = require('path');

/**
 * Extracts valid image URLs from inline background styles in index.html
 * @param {string} baseDir
 * @param {string[]} ignoreList
 * @returns {Promise<string[]>}
 */
async function extractHtmlBackgroundUrls(baseDir, ignoreList = []) {
    const htmlPath = path.join(baseDir, 'index.html');
    const urls = new Set();

    try {
        await fs.access(htmlPath);
    } catch {
        return []; // No index.html found
    }

    const html = await fs.readFile(htmlPath, 'utf-8');
    const matches = [
        ...html.matchAll(
            /background(?:-image)?:\s*url\((['"]?)([^'")]+)\1\)/gi,
        ),
    ];

    for (const [, , rawUrl] of matches) {
        if (
            rawUrl.startsWith('data:') ||
            rawUrl.startsWith('http') ||
            rawUrl.includes('#')
        )
            continue;

        const relativePath = decodeURIComponent(rawUrl.split('?')[0]);
        const resolvedPath = path.resolve(baseDir, relativePath);
        const relativeToBase = path
            .relative(baseDir, resolvedPath);

        const topFolder = relativeToBase.split('/')[0];
        if (ignoreList.includes(topFolder)) continue;

        try {
            await fs.access(resolvedPath);
            urls.add(relativeToBase);
        } catch {
            // skip non-existing files
        }
    }

    return [...urls];
}

module.exports = { extractHtmlBackgroundUrls };
