// @ts-check
const fs = require('fs/promises');
const path = require('path');

/**
 * Gets the HAR file content and returns array of URLs with status 200
 * @param {Object} harData HAR file content
 * @returns {string[]} Array of URLs with status 200
 */
function extractSuccessfullURLs(harData) {
    const successfulURLs = [];

    for (const entry of harData.log.entries) {
        const requestURL = entry.request.url;
        const responseStatus = entry.response.status;

        if (responseStatus === 200) {
            try {
                const urlObj = new URL(requestURL);
                let pathname = decodeURIComponent(urlObj.pathname).trim();
                successfulURLs.push(pathname);
            } catch (error) {
                // Invalid URL — skip it silently
            }
        }
    }

    console.log(successfulURLs);

    return removeBaseFromSuccessfullURLs(successfulURLs).splice(1); // strip the first empty item
}

/**
 * Removes base from url
 * @param {string[]} successfullURLs Array of urls
 * @returns {string[]} Array of URLs without base
 */
function removeBaseFromSuccessfullURLs(successfullURLs) {
    const cleanedURLs = [];

    successfullURLs.forEach((url) => {
        let cleanedURL = url.replace(successfullURLs[0], '');
        cleanedURLs.push(cleanedURL);
    });

    return cleanedURLs;
}

/**
 * Saves an array of URLs to a text file.
 * Creates the output directory if it doesn't exist.
 *
 * @param {string[]} urls - Array of URLs to save
 * @param {string} originalFilename - Original HAR filename (used to name output)
 * @returns {Promise<string>} Path to the saved file
 */
async function saveUrlsToFile(urls, originalFilename) {
    const outputDir = path.join(__dirname, '../outputs');
    const baseName = path.basename(
        originalFilename,
        path.extname(originalFilename),
    );
    const timestamp = Date.now();
    const outputFile = path.join(
        outputDir,
        `${baseName}-${timestamp}-success.txt`,
    );

    try {
        await fs.mkdir(outputDir, { recursive: true });
    } catch (err) {
        throw new Error(`Failed to create output directory: ${err.message}`);
    }

    const content = urls.join('\n');

    try {
        await fs.writeFile(outputFile, content, 'utf-8');
    } catch (err) {
        throw new Error(`Failed to write URL file: ${err.message}`);
    }

    return outputFile;
}

module.exports = { extractSuccessfullURLs, saveUrlsToFile };
