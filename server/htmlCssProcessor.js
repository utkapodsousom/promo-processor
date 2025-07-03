const fs = require('fs/promises');
const path = require('path');
const cheerio = require('cheerio');
const logger = require('../utils/logger');

/**
 * Replaces image references in index.html with .webp versions
 * @param {string} baseDir - Path to the extracted directory
 * @returns {Promise<void>}
 */
async function replaceImageExtensionsToWebp(baseDir) {
    const indexPath = path.join(baseDir, 'index.html');
    const cssPath = path.join(baseDir, 'cleaned.css');

    try {
        const html = await fs.readFile(indexPath, 'utf-8');
        const $ = cheerio.load(html);

        // Update <img src="">
        $('img').each((_, el) => {
            const src = $(el).attr('src');
            if (src && /\.(jpe?g|png)$/i.test(src)) {
                $(el).attr('src', src.replace(/\.(jpe?g|png)$/i, '.webp'));
            }
        });

        // Update inline style="background-image: url(...)"
        $('[style]').each((_, el) => {
            const style = $(el).attr('style');
            if (style && /\.(jpe?g|png)\)/i.test(style)) {
                const updated = style.replace(/\.(jpe?g|png)(?=\))/gi, 'webp');
                $(el).attr('style', updated);
            }
        });

        // Update <source srcset="..."> if present
        $('source').each((_, el) => {
            const srcset = $(el).attr('srcset');
            if (srcset && /\.(jpe?g|png)$/i.test(srcset)) {
                $(el).attr(
                    'srcset',
                    srcset.replace(/\.(jpe?g|png)$/i, '.webp'),
                );
            }
        });

        // Save updated HTML back to index.html
        await fs.writeFile(indexPath, $.html(), 'utf-8');

        logger.info(`[UPDATED] index.html references converted to .webp`);
    } catch (err) {
        logger.error(`[SKIPPED] Could not update index.html - ${err.message}`);
    }

    try {
        const css = await fs.readFile(cssPath, 'utf-8');
        const updatedCss = css.replace(/\.(jpe?g|png)(?=[)"'\s])/gi, '.webp');
        await fs.writeFile(cssPath, updatedCss, 'utf-8');
        logger.info('[UPDATE] cleaned.css image paths converted to .webp');
    } catch (err) {
        logger.error(`[ERROR] Failed to update cleaned.css: ${err.message}`);
    }
}

module.exports = { replaceImageExtensionsToWebp };
