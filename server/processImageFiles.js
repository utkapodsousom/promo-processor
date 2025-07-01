const path = require('path');
const fs = require('fs/promises');
const sharp = require('sharp');
const { walkFiles } = require('./processFilesInBaseDir');
const logger = require('../utils/logger');

/**
 * Scales large images (jpg, jpeg, png, webp) in the directory tree.
 * Makes a copy to an "original/" folder and resizes to the maxSize.
 * @param {string} baseDir
 * @param {number} maxSize
 */
async function scaleLargeImages(baseDir, maxSize = 1200) {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const allFiles = await walkFiles(baseDir);

    for (const filePath of allFiles) {
        const ext = path.extname(filePath).toLowerCase();
        if (!imageExtensions.includes(ext)) continue;

        try {
            const image = sharp(filePath);
            const metadata = await image.metadata();

            if (metadata.width && metadata.width > maxSize) {
                const imageDir = path.dirname(filePath);
                const imageName = path.basename(filePath);
                const originalDir = path.join(imageDir, 'original');

                await fs.mkdir(originalDir, { recursive: true });

                const originalCopy = path.join(originalDir, imageName);
                await fs.copyFile(filePath, originalCopy);

                try {
                    const tempPath = `${filePath}.temp`;

                    await image.resize({ width: maxSize }).toFile(tempPath);
                    await fs.rename(tempPath, filePath); // Replace original
                } catch (resizeErr) {
                    logger.error(
                        `[SKIPPED] ${filePath} - Resize failed: ${resizeErr.message}`,
                    );
                }

                logger.info(
                    `[RESIZED] ${path.relative(baseDir, filePath)} (original backed up)`,
                );
            }
        } catch (err) {
            logger.error(`[SKIPPED] ${filePath} - ${err.message}`);
        }
    }
}

module.exports = { scaleLargeImages };
