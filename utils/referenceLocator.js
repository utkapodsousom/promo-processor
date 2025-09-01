const fs = require('fs/promises');
const path = require('path');

/**
 * Determines where the relative image path is referenced.
 * @param {string} baseDir Base extracted folder
 * @param {string} relativePath Image path relative to baseDir
 * @returns {Promise<'html' | 'css' | null>}
 */
async function determineReferenceLocation(baseDir, relativePath) {
    const encodedPath = encodeURI(relativePath);
    const indexPath = path.join(baseDir, 'index.html');
    const cssPath = path.join(baseDir, 'cleaned.css');

    try {
        const [html, css] = await Promise.all([
            fs.readFile(indexPath, 'utf-8').catch(() => ''),
            fs.readFile(cssPath, 'utf-8').catch(() => ''),
        ]);

        if (html.includes(relativePath) || html.includes(encodedPath)) {
            return 'html';
        }

        if (css.includes(relativePath) || css.includes(encodedPath)) {
            return 'css';
        }

        return null;
    } catch {
        return null;
    }
}

module.exports = { determineReferenceLocation };