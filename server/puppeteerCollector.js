const puppeteer = require('puppeteer');
const express = require('express');
const http = require('http');
const fs = require('fs/promises');
const logger = require('../utils/logger');

/**
 * Starts a temporary HTTP server from given baseDir and returns { server, url }
 * @param {string} baseDir - Local directory to serve (e.g., extracted ZIP path)
 * @returns {Promise<{server: http.Server, url: string}>}
 */
async function startTempServer(baseDir) {
    return new Promise((resolve) => {
        const app = express();
        app.use(express.static(baseDir));

        const server = http.createServer(app);
        server.listen(0, () => {
            const { port } = server.address();
            const url = `http://localhost:${port}`;
            logger.info(`[TempServer] Serving ${baseDir} at ${url}`); // ✅ Log assigned port
            resolve({ server, url });
        });
    });
}

/**
 * Uses Puppeteer to collect URLs that return HTTP 200 from a local static site.
 * @param {string} baseDir - Folder to serve and scan
 * @param {string} outputFile - Path to save the collected URLs
 * @returns {Promise<string[]>}
 */
async function collect200Responses(baseDir, outputFile) {
    const { server, url } = await startTempServer(baseDir);
    const browser = await puppeteer.launch({ headless: 'new' });
    // const browser = await puppeteer.launch({
    //     headless: 'new',
    //     executablePath: '/opt/procleaner9000/chrome/linux-140.0.7281.0/chrome-linux64/chrome',
    //     args: ['--no-sandbox', '--disable-setuid-sandbox'],
    // });
    const page = await browser.newPage();

    const successfullURLs = new Set();

    page.on('response', (response) => {
        try {
            const rawUrl = response.url();
            if (!rawUrl || typeof rawUrl !== 'string') return; // skip bad values

            if (response.status() === 200) {
                const resUrl = new URL(rawUrl);
                successfullURLs.add(resUrl.pathname.replace(/^\/+/, ''));
            }
        } catch (err) {
            logger.error(
                `Error parsing response URL: ${err.message}`,
                response.url?.(),
            );
        }
    });

    try {
        try {
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            await autoScroll(page);
            await new Promise((r) => setTimeout(r, 500));
        } catch (err) {
            looger.error('Puppeteer error:', err.message);
        } finally {
            await browser.close();
            server.close(); // ✅ Ensures it's always closed
        }
    } catch (err) {
        logger.error('Puppeteer navigation error:', err.message);
    }

    const result = Array.from(successfullURLs).sort();
    await fs.writeFile(outputFile, result.join('\n'), 'utf8');

    return result.splice(1); // strip the first empty item
}

/**
 * Scrolls to the bottom of the page to trigger lazy-loading
 * @param {import('puppeteer').Page} page
 */
async function autoScroll(page) {
    await page.evaluate(async () => {
        await new Promise((resolve) => {
            let totalHeight = 0;
            const distance = 200;
            const timer = setInterval(() => {
                const scrollHeight = document.body.scrollHeight;
                window.scrollBy(0, distance);
                totalHeight += distance;

                if (totalHeight >= scrollHeight - window.innerHeight) {
                    clearInterval(timer);
                    resolve();
                }
            }, 100);
        });
    });
}

module.exports = { collect200Responses };
