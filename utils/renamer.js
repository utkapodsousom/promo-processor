// @ts-check
const fs = require('fs/promises');
const path = require('path');
const logger = require('./logger');

/**
 * Renames index.php to index.html if index.html does not already exist.
 *
 * @param {string} dir - Directory containing the index file
 * @returns {Promise<boolean>} - true if renamed, false otherwise
 */
async function renamePhpToHtml(dir) {
    const phpPath = path.join(dir, 'index.php');
    const htmlPath = path.join(dir, 'index.html');

    try {
        await fs.access(htmlPath); // index.html exists
        logger.info('[SWAP] index.html already exists — skipping rename');
        return false;
    } catch {
        // index.html does not exist
    }

    try {
        await fs.access(phpPath); // check if index.php exists
        await fs.rename(phpPath, htmlPath);
        logger.info('[SWAP] Renamed index.php → index.html');
        return true;
    } catch {
        logger.info('[SWAP] No index.php found — skipping rename');
        return false;
    }
}

/**
 * Reverts index.html back to index.php only if index.html exists.
 *
 * @param {string} dir - Directory to operate in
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
        logger.info('[SWAP] No index.html to revert — skipping');
    }
}

module.exports = { renameHtmlToPhp, renamePhpToHtml };
