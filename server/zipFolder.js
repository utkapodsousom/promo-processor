// @ts-check
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

/**
 * Zips a directory and returns the path to the ZIP file
 * @param {string} folderPath - Path to the folder to zip
 * @returns {Promise<string>} - Path to the created ZIP file
 */
async function zipFolder(folderPath) {
    const folderName = path.basename(folderPath);
    const zipFilePath = path.join('outputs', `${folderName}.zip`);

    // Ensure outputs directory exists
    await fs.promises.mkdir('outputs', { recursive: true });

    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(zipFilePath);
        const archive = archiver('zip', { zlib: { level: 9 } });

        output.on('close', () => resolve(zipFilePath));
        archive.on('error', (err) => reject(err));

        archive.pipe(output);
        archive.directory(folderPath, false); // zip contents, not the folder itself
        archive.finalize();
    });
}

module.exports = { zipFolder };
