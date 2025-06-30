const fs = require('fs/promises');
const path = require('path');

/**
 * Reads and parses a HAR file.
 * @param {string} filePath - Path to the HAR file
 * @returns {Promise<Object>} Parsed HAR JSON
 * @throws {Error} If file is not .har or JSON is invalid
 */
async function parseHarFile(filePath) {
    console.log(filePath);
    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.har') {
        throw new Error('File does not have .har extension.');
    }

    const raw = await fs.readFile(filePath, 'utf-8');
    let parsed;

    try {
        parsed = JSON.parse(raw);
    } catch (err) {
        throw new Error('HAR file is not valid JSON.');
    }

    if (!parsed.log || !Array.isArray(parsed.log.entries)) {
        throw new Error('HAR file structure is invalid.');
    }

    return parsed;
}

module.exports = { parseHarFile };
