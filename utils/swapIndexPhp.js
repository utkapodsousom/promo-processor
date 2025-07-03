// @ts-check
const fs = require('fs/promises');
const path = require('path');
const logger = require('./logger');

/**
 * Temporarily renames index.php to index.html (if present),
 * and allows processing as HTML, then reverts it.
 *
 * @param {string} dir - Base directory to look in
 * @param {Function} fn - Async function to run while index is renamed
 */
async function renamePhpToHtml(dir, fn) {
    const phpPath = path.join(dir, 'index.php');
    const htmlPath = path.join(dir, 'index.html');
    let renamed = false;

    try {
        await fs.access(phpPath);
        await fs.rename(phpPath, htmlPath);
        renamed = true;
        logger.info('[SWAP] Renamed index.php → index.html');
    } catch {
        // index.php doesn't exist — do nothing
    }

    try {
        await fn();
    } finally {
        if (renamed) {
            await fs.rename(htmlPath, phpPath);
            logger.info('[SWAP] Reverted index.html → index.php');
        }
    }
}

module.exports = { renamePhpToHtml };
