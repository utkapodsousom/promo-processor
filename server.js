const express = require('express');
const multer = require('multer');
const fs = require('fs/promises');
const fsExtra = require('fs-extra');
const path = require('path');
const logger = require('./utils/logger');
const { extractZipFile } = require('./server/zipExtractor');
const {
    moveMatchingFilesToUseless,
    removeEmptyDirectories,
} = require('./server/processFilesInBaseDir');
const { scaleAndConvertImages } = require('./server/processImageFiles');
const { replaceImageExtensionsToWebp } = require('./server/htmlCssProcessor');
const { cleanCss } = require('./server/cleanCss');
const { zipFolder } = require('./server/zipFolder');
const { renamePhpToHtml, renameHtmlToPhp } = require('./utils/renamer');
const { extractCssImageUrls } = require('./server/extractCssImageUrls');
const {
    extractHtmlBackgroundUrls,
} = require('./server/extractHtmlBackgroundUrls');
const { collect200Responses } = require('./server/puppeteerCollector');
const { scanSpyScripts } = require('./utils/scanSpyScripts');

const app = express();

app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use('/outputs', express.static('outputs'));

/**
 * Custom multer storage to preserve original file extension.
 */
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const correctedName = Buffer.from(file.originalname, 'latin1').toString(
            'utf-8',
        );
        const base = path.basename(correctedName, ext);
        const safeName = base.replace(/[^\w\-]/g, '_');
        const timestamp = Date.now();
        cb(null, `${safeName}-${timestamp}${ext}`);
    },
});

const upload = multer({ storage });

/**
 * @param {string} filePath
 * @returns {Promise<boolean>}
 */
async function isZipFile(filePath) {
    const buffer = await fs.readFile(filePath);
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
}

const logSubscribers = [];

app.get('/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // ensures headers are sent immediately

    res.write('\n'); // keeps the connection open
    logSubscribers.push(res);

    req.on('close', () => {
        const i = logSubscribers.indexOf(res);
        if (i !== -1) logSubscribers.splice(i, 1);
    });
});

// This sends logs to clients
logger.setBroadcastFunction((msg) => {
    const text =
        typeof msg === 'string'
            ? msg
            : `${msg.timestamp} [${msg.level.toUpperCase()}] ${msg.message}` ||
              JSON.stringify(msg);

    for (const res of logSubscribers) {
        res.write(`data: ${text}\n\n`);
    }
});

// Serve error.html manually at /error
app.get('/error', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'error.html'));
});

app.post('/logs/clear', async (req, res) => {
    try {
        await fs.writeFile(
            path.join(__dirname, 'logs', 'app.log'),
            '',
            'utf-8',
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

const ignoreItems = [
    'index.html',
    'index.php',
    'backfix.js',
    'form',
    'comment-widget',
    'crypto-widget',
    'comments-fb',
    'profit-widget',
    'cheque',
    'FoorbarW',
    'StepsW',
];

app.post(
    '/upload',
    upload.fields([{ name: 'zipfile', maxCount: 1 }]),
    async (req, res) => {
        try {
            const zip = req.files?.zipfile?.[0];
            const maxWidth = parseInt(req.body?.maxWidth, 10) || 1200;
            const quality = parseInt(req.body?.quality, 10) || 85;

            if (!zip) {
                logger.error('Missing ZIP file');
                return res
                    .status(400)
                    .redirect(
                        `/error?message=${encodeURIComponent('ZIP file is required.')}`,
                    );
            }

            const correctedName = Buffer.from(
                zip.originalname,
                'latin1',
            ).toString('utf-8');
            
            if (!(await isZipFile(zip.path))) {
                logger.error(`Invalid ZIP file: ${correctedName}`);
                return res
                    .status(400)
                    .redirect(
                        `/error?message=${encodeURIComponent('Invalid ZIP file.')}`,
                    );
            }

            const zipExtractPath = await extractZipFile(
                zip.path,
                correctedName
            );
            logger.info(`ZIP file extracted to: ${zipExtractPath}`);

            await renamePhpToHtml(zipExtractPath);

            const outputPath = path.resolve('outputs', 'puppeteer-urls.txt');
            const urlsFromPuppeteer = await collect200Responses(
                zipExtractPath,
                outputPath,
            );
            logger.info(
                `Collected ${urlsFromPuppeteer.length} URLs from Puppeteer`,
            );

            const urlsFromCSS = await extractCssImageUrls(
                zipExtractPath,
                ignoreItems,
            );
            const htmlBgUrls = await extractHtmlBackgroundUrls(
                zipExtractPath,
                ignoreItems,
            );

            const urlsWith200 = [
                ...new Set([
                    ...urlsFromPuppeteer,
                    ...urlsFromCSS,
                    ...htmlBgUrls,
                ]),
            ];

            logger.info(
                `Merged ${urlsWith200.length} total referenced URLs (PUPRT + CSS)`,
            );

            // Decode URL-encoded paths for accurate file matching
            const decodedUrls = urlsWith200
                .map((url) => decodeURIComponent(url))
                .filter((url) => {
                    return !ignoreItems.some((ignored) =>
                        url.startsWith(ignored + '/'),
                    );
                });

            await moveMatchingFilesToUseless(
                zipExtractPath,
                decodedUrls,
                ignoreItems,
            ); // or true for dry run

            await removeEmptyDirectories(zipExtractPath, '_useless');

            await scaleAndConvertImages(zipExtractPath, maxWidth, quality);

            await cleanCss(zipExtractPath);
            await replaceImageExtensionsToWebp(zipExtractPath);
            await scanSpyScripts(zipExtractPath);

            await renameHtmlToPhp(zipExtractPath);

            const zippedFilePath = await zipFolder(zipExtractPath);
            logger.info(`Zipped processed folder: ${zippedFilePath}`);

            try {
                await fsExtra.remove(zipExtractPath);
                logger.info(`Cleaned up extracted folder: ${zipExtractPath}`);
            } catch (err) {
                logger.error(
                    `Failed to remove extracted folder: ${err.message}`,
                );
            }

            const zipFileName = path.basename(zippedFilePath);
            res.json({
                message: 'Processing complete.',
                zipUrl: `/outputs/${zipFileName}`,
            });
        } catch (err) {
            logger.error(`Unexpected error: ${err.message}`);
            return res
                .status(500)
                .redirect(`/error?message=${encodeURIComponent(err.message)}`);
        }
    },
);

app.listen(3000, () => {
    logger.info('Server listening at http://localhost:3000');
});
