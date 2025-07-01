// @ts-check
const path = require('path');
const fs = require('fs/promises');
const cheerio = require('cheerio');
const { PurgeCSS } = require('purgecss');
const logger = require('../utils/logger');

/**
 * Cleans unused CSS from index.html using PurgeCSS and rewrites the file to use cleaned CSS.
 * @param {string} baseDir - Path to the extracted base directory
 * @returns {Promise<void>}
 */
async function cleanCss(baseDir) {
    const indexPath = path.join(baseDir, 'index.html');
    const cleanedCssFile = 'cleaned.css';
    const cleanedCssPath = path.join(baseDir, cleanedCssFile);

    try {
        // Load and parse HTML
        const html = await fs.readFile(indexPath, 'utf-8');
        const $ = cheerio.load(html);

        // 1. Clean linked CSS files
        const cssLinks = $('link[rel="stylesheet"]')
            .map((_, el) => $(el).attr('href'))
            .get()
            .filter(Boolean)
            .map((href) => path.join(baseDir, href));

        let cleanedCss = '';

        if (cssLinks.length > 0) {
            const purgeResult = await new PurgeCSS().purge({
                content: [indexPath],
                css: cssLinks,
            });

            cleanedCss = purgeResult.map((r) => r.css).join('\n');
            await fs.writeFile(cleanedCssPath, cleanedCss, 'utf-8');
            logger.info(`[PURGE] Cleaned external CSS → ${cleanedCssFile}`);
        }

        // 2. Clean <style> tags inline
        const styleTags = $('style').toArray();
        for (const styleTag of styleTags) {
            const originalCss = $(styleTag).html() || '';

            const purgeInline = await new PurgeCSS().purge({
                content: [indexPath],
                css: [{ raw: originalCss }],
            });

            if (purgeInline.length > 0) {
                $(styleTag).html(purgeInline[0].css);
                logger.info(
                    `[PURGE] Cleaned <style> block (${originalCss.length} → ${purgeInline[0].css.length} chars)`,
                );
            }
        }

        // 3. Remove old <link> and insert the new cleaned CSS link
        $('link[rel="stylesheet"]').remove();

        if (cleanedCss) {
            $('head').append(
                `<link rel="stylesheet" href="${cleanedCssFile}">`,
            );
        }

        // 4. Save updated HTML
        await fs.writeFile(indexPath, $.html(), 'utf-8');
        logger.info(
            `[INDEX.HTML] Updated with cleaned CSS and purged inline styles`,
        );
    } catch (err) {
        logger.error(`[ERROR] PurgeCSS failed: ${err.message}`);
    }
}

module.exports = { cleanCss };
