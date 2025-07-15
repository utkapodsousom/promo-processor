// @ts-check
const path = require('path');
const fs = require('fs/promises');
const { unlink } = require('node:fs');
const sharp = require('sharp');
const { walkFiles } = require('./processFilesInBaseDir');
const logger = require('../utils/logger');

/**
 * Scales large images (jpg, jpeg, png, webp) in the directory tree.
 * Makes a copy to an "original/" folder and resizes to the maxWidth.
 * @param {string} baseDir
 * @param {number} maxWidth
 */
async function scaleAndConvertImages(baseDir, maxWidth, quality) {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const allFiles = await walkFiles(baseDir);

    for (const filePath of allFiles) {
        const ext = path.extname(filePath).toLowerCase();
        if (!imageExtensions.includes(ext)) continue;

        try {
            const image = sharp(filePath);
            const metadata = await image.metadata();
            const imageDir = path.dirname(filePath);
            const imageName = path.basename(filePath);

            if (metadata.width && metadata.width > maxWidth) {
                const originalDir = path.join(imageDir, '_original');

                await fs.mkdir(originalDir, { recursive: true });

                const originalCopy = path.join(originalDir, imageName);
                await fs.copyFile(filePath, originalCopy);

                image.resize({ width: maxWidth });

                logger.info(
                    `[RESIZED] ${path.relative(baseDir, filePath)} (original backed up)`,
                );
            }

            const desiredWebpPath = path.join(
                imageDir,
                `${imageName.split('.')[0]}.webp`,
            );
            const uniqueWebpPath = await getUniqueWebpPath(desiredWebpPath);

            if (ext !== '.webp') {
                // await image.toFile(uniqueWebpPath);
                await image.webp({ quality: quality }).toFile(uniqueWebpPath);
                unlink(filePath, (e) => {
                    if (e) {
                        logger.error(`[ERROR] ${path.relative(baseDir, filePath)} file failed to remove`);
                    }
                    logger.info(`[DELETED] ${path.relative(baseDir, filePath)}`);
                });
            }

            logger.info(
                `[CONVERTED] ${path.relative(baseDir, filePath)} - ${path.relative(baseDir, uniqueWebpPath)}`,
            );
        } catch (err) {
            logger.error(`[SKIPPED] ${filePath} - ${err.message}`);
        }
    }
}

/**
 * Ensures the output .webp filename does not overwrite any existing file.
 * @param {string} targetPath - Path where .webp file would be saved
 * @returns {Promise<string>} A unique path
 */
async function getUniqueWebpPath(targetPath) {
    const dir = path.dirname(targetPath);
    const base = path.basename(targetPath, '.webp');

    let candidate = targetPath;
    let counter = 1;

    while (true) {
        try {
            await fs.access(candidate);
            candidate = path.join(dir, `${base}-${counter}.webp`);
            counter++;
        } catch {
            return candidate; // File does not exist
        }
    }
}

module.exports = { scaleAndConvertImages };
