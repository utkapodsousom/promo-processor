const fs = require('fs/promises');
const fssync = require('fs');
const path = require('path');
const unzipper = require('unzipper');

/**
 * Moves all files from a source directory to the target directory.
 * @param {string} sourceDir
 * @param {string} targetDir
 */
async function flattenSingleFolder(sourceDir, targetDir) {
  const items = await fs.readdir(sourceDir, { withFileTypes: true });

  if (items.length === 1 && items[0].isDirectory()) {
    const innerDir = path.join(sourceDir, items[0].name);
    const innerItems = await fs.readdir(innerDir);

    for (const item of innerItems) {
      const src = path.join(innerDir, item);
      const dest = path.join(sourceDir, item);
      await fs.rename(src, dest);
    }

    await fs.rmdir(innerDir);
  }
}

/**
 * Extracts a ZIP archive to /extracted/<name-timestamp>,
 * deletes the original ZIP file, and flattens folders if needed.
 *
 * @param {string} zipPath
 * @param {string} originalFilename
 * @returns {Promise<string>} Extracted folder path
 */
async function extractZipFile(zipPath, originalFilename) {
  const extractBase = path.join(__dirname, '../extracted');
  const baseName = path.basename(originalFilename, path.extname(originalFilename));
  const timestamp = Date.now();
  const extractPath = path.join(extractBase, `${baseName}-${timestamp}`);

  await fs.mkdir(extractPath, { recursive: true });

  return new Promise((resolve, reject) => {
    fssync.createReadStream(zipPath)
      .pipe(unzipper.Extract({ path: extractPath }))
      .on('close', async () => {
        try {
          await fs.unlink(zipPath); // Delete ZIP
          await flattenSingleFolder(extractPath); // Flatten if nested
          resolve(extractPath);
        } catch (err) {
          reject(new Error(`Extraction succeeded, but cleanup failed: ${err.message}`));
        }
      })
      .on('error', reject);
  });
}

module.exports = { extractZipFile };
