require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');

const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static('public'));

// Configure multer for file upload
const upload = multer({
    dest: 'uploads/',
});

/**
 * Check if file is a ZIP archive.
 * @param {string} filePath
 * @returns {boolean}
 */
function isZipFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  return buffer[0] === 0x50 && buffer[1] === 0x4B;
}

/**
 * Handle ZIP file upload and validate format.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file?.path) { 
        logger.error('No file uploaded');
        return res.status(400).send('No file uploaded.');
    }
    
    const filePath = path.join(__dirname, req.file.path);
    logger.info(`Received file: ${req.file.originalname}`)

    if (!isZipFile(filePath)) {
        logger.error(`File ${req.file.originalname} is not a valid ZIP`);
        return res.status(400).send('Only ZIP archives are allowed.');
    }

    // Run your custom script here, e.g., analyzeFile.js
    exec(`node server/fileHandler.js ${filePath}`, (error, stdout, stderr) => {
        if (error) {
            console.error(`Error: ${error.message}`);
            return res.status(500).send('Error processing file.');
        }
        if (stderr) {
            console.error(`Stderr: ${stderr}`);
        }
        console.log(`Script Output: ${stdout}`);
        res.send('File uploaded and processed successfully.');
    });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
