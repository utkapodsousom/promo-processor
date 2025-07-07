// @ts-check
const fs = require('fs/promises');
const path = require('path');
const logger = require('./logger');

/**
 * Renames index.php to index.html if it exists.
 *
 * @param {string} dir - Directory containing the index file
 * @returns {Promise<boolean>} - Returns true if a rename was done
 */
async function renamePhpToHtml(dir) {
    const phpPath = path.join(dir, 'index.php');
    const htmlPath = path.join(dir, 'index.html');

    try {
        await fs.access(phpPath);
        await fs.rename(phpPath, htmlPath);
        logger.info('[SWAP] Renamed index.php → index.html');
        return true;
    } catch {
        return false;
    }
}

/**
 * Reverts index.html back to index.php if previously renamed.
 *
 * @param {string} dir - Directory containing the index file
 * @returns {Promise<void>}
 */
async function renameHtmlToPhp(dir) {
    const phpPath = path.join(dir, 'index.php');
    const htmlPath = path.join(dir, 'index.html');

    try {
        await fs.access(htmlPath);
        await fs.rename(htmlPath, phpPath);
        logger.info('[SWAP] Reverted index.html → index.php');
    } catch {
        // File does not exist, do nothing
    }
}

module.exports = { renameHtmlToPhp, renamePhpToHtml };