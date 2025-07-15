// @ts-check
const fs = require('fs/promises');
const path = require('path');
const logger = require('../utils/logger');
const ignoredItems = require('../utils/ignoredItems');

/**
 * Walks through directory recursively and returns all files.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function walkFiles(dir, ignoreDirs = ignoredItems) {
    const files = [];

    async function walk(currentPath) {
        const entries = await fs.readdir(currentPath, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(currentPath, entry.name);

            if (entry.isDirectory()) {
                if (ignoreDirs.includes(entry.name)) continue;
                await walk(fullPath);
            } else {
                files.push(fullPath);
            }
        }
    }

    await walk(dir);
    return files;
}

/**
 * Processes a directory and moves files to _useless/ if they match known URLs.
 * @param {string} baseDir - Path to extracted directory
 * @param {string[]} urlsWith200 - List of URLs with status 200
 * @param {string[]} ignoreList - List of substrings or file names to ignore
 * @param {boolean} dryRun - If true, only log what would be moved
 */
async function moveMatchingFilesToUseless(
    baseDir,
    urlsWith200,
    ignoreList,
    dryRun = false,
) {
    const allFiles = await walkFiles(baseDir);
    const uselessDir = path.join(baseDir, '_useless');

    if (!dryRun) {
        await fs.mkdir(uselessDir, { recursive: true });
    }

    for (const filePath of allFiles) {
        const relative = path.relative(baseDir, filePath).replace(/\\/g, '/'); // normalize on Windows

        if (shouldIgnore(relative, ignoreList)) {
            continue;
        }

        if (!urlsWith200.includes(relative)) {
            const dest = path.join(uselessDir, path.basename(filePath));
            if (dryRun) {
                logger.info(
                    `[DRY RUN] Would move: ${relative} → _useless/${path.basename(filePath)}`,
                );
            } else {
                await fs.rename(filePath, dest);
                logger.info(`[MOVED] ${relative} → _useless/`);
            }
        }
    }
}

/**
 * Determines if a file path should be ignored based on an ignore list.
 * @param {string} relativePath - Relative file path
 * @param {string[]} ignoreList - List of substrings or file names to ignore
 * @returns {boolean}
 */
function shouldIgnore(relativePath, ignoreList) {
    return ignoreList.some((ignoreItem) => relativePath.includes(ignoreItem));
}

/**
 * Recursively removes all empty directories inside the base directory,
 * excluding the _useless folder.
 * @param {string} baseDir
 * @param {string} skipFolderName - Folder name to skip (e.g., "_useless")
 */
async function removeEmptyDirectories(baseDir, skipFolderName = '_useless') {
    const entries = await fs.readdir(baseDir, { withFileTypes: true });

    for (const entry of entries) {
        const fullPath = path.join(baseDir, entry.name);

        if (entry.isDirectory()) {
            if (entry.name === skipFolderName) continue;

            await removeEmptyDirectories(fullPath, skipFolderName); // recurse

            // Check again after recursion
            const after = await fs.readdir(fullPath);
            if (after.length === 0) {
                await fs.rmdir(fullPath);
                logger.info(
                    `[CLEANUP] Removed empty folder: ${path.relative(baseDir, fullPath)}`,
                );
            }
        }
    }
}

module.exports = {
    moveMatchingFilesToUseless,
    removeEmptyDirectories,
    walkFiles,
};
