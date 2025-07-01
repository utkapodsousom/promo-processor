// @ts-check
const { URL } = require('url');

/**
 * Converts full URL to relative path for matching
 * @param {string} url
 * @returns {string} cleaned path like '/assets/js/script.js'
 */
function getUrlPath(url) {
    try {
        const parsed = new URL(url);
        return decodeURIComponent(parsed.pathname);
    } catch {
        return ''; // fallback for malformed URLs
    }
}

module.exports = { getUrlPath };
