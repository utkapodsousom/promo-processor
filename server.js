const express = require('express');
const multer = require('multer');
const fs = require('fs/promises');
const path = require('path');
const logger = require('./utils/logger');
const { parseHarFile } = require('./server/harParser');
const { extractSuccessfullURLs } = require('./server/harProcessor');
const { extractZipFile } = require('./server/zipExtractor');
const {
    moveMatchingFilesToUseless,
    removeEmptyDirectories,
} = require('./server/processFilesInBaseDir');
const { scaleAndConvertImages } = require('./server/processImageFiles');
const { replaceImageExtensionsToWebp } = require('./server/htmlCssProcessor');
const { cleanCss } = require('./server/cleanCss');
const { zipFolder } = require('./server/zipFolder');
const { renamePhpToHtml } = require('./utils/swapIndexPhp');
const { extractCssImageUrls } = require('./server/extractCssImageUrls');
const {
    extractHtmlBackgroundUrls,
} = require('./server/extractHtmlBackgroundUrls');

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
        const base = path.basename(file.originalname, ext);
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

// Serve error.html manually at /error
app.get('/error', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'error.html'));
});

const ignoreItems = [
    'index.html',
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
    upload.fields([
        { name: 'zipfile', maxCount: 1 },
        { name: 'harfile', maxCount: 1 },
    ]),
    async (req, res) => {
        try {
            const zip = req.files?.zipfile?.[0];
            const har = req.files?.harfile?.[0];
            const maxWidth = parseInt(req.body.maxWidth, 10) || 1200;
            const quality = parseInt(req.body.quality, 10) || 85;

            if (!zip || !har) {
                logger.error('Missing ZIP or HAR file');
                return res
                    .status(400)
                    .redirect(
                        `/error?message=${encodeURIComponent('Both ZIP and HAR files are required.')}`,
                    );
            }

            if (!(await isZipFile(zip.path))) {
                logger.error(`Invalid ZIP file: ${zip.originalname}`);
                return res
                    .status(400)
                    .redirect(
                        `/error?message=${encodeURIComponent('Invalid ZIP file.')}`,
                    );
            }

            const zipExtractPath = await extractZipFile(
                zip.path,
                zip.originalname,
            );
            logger.info(`ZIP file extracted to: ${zipExtractPath}`);

            let harContent;
            try {
                harContent = await parseHarFile(har.path);
                logger.info(
                    `Parsed HAR file successfully: ${har.originalname}`,
                );
            } catch (err) {
                logger.error(`HAR file error: ${err.message}`);
                return res.redirect(
                    `/error?message=${encodeURIComponent(err.message)}`,
                );
            }

            const urlsFromHAR = extractSuccessfullURLs(harContent);
            const urlsFromCSS = await extractCssImageUrls(
                zipExtractPath,
                ignoreItems,
            );
            const htmlBgUrls = await extractHtmlBackgroundUrls(
                zipExtractPath,
                ignoreItems,
            );

            const urlsWith200 = [
                ...new Set([...urlsFromHAR, ...urlsFromCSS, ...htmlBgUrls]),
            ];

            logger.info(
                `Merged ${urlsWith200.length} total referenced URLs (HAR + CSS)`,
            );
            sendLogToClients(
                `Extracted ${urlsWith200.length} successfull URLs`,
            );

            await moveMatchingFilesToUseless(
                zipExtractPath,
                urlsWith200,
                ignoreItems,
            ); // or true for dry run

            await removeEmptyDirectories(zipExtractPath, '_useless');

            await scaleAndConvertImages(zipExtractPath, maxWidth, quality);

            await renamePhpToHtml(zipExtractPath, async () => {
                await cleanCss(zipExtractPath);
                await replaceImageExtensionsToWebp(zipExtractPath);
            });

            const zippedFilePath = await zipFolder(zipExtractPath);
            logger.info(`Zipped processed folder: ${zippedFilePath}`);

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

const logSubscribers = [];

app.get('/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    res.flushHeaders?.(); // optional, helpful with some proxies
    res.write(`data: Connected to log stream\n\n`); // <-- this helps keep connection alive

    logSubscribers.push(res);
    req.on('close', () => {
        const index = logSubscribers.indexOf(res);
        if (index !== -1) logSubscribers.splice(index, 1);
    });
});

// Keep SSE connection alive
setInterval(() => {
    logSubscribers.forEach((res) => {
        res.write(': keep-alive\n\n');
    });
}, 30000);

function sendLogToClients(message) {
    logSubscribers.forEach((sub) => {
        sub.write(`data: ${message}\n\n`);
    });
}

app.listen(3000, () => {
    logger.info('Server listening at http://localhost:3000');
});
