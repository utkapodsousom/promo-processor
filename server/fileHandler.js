const fs = require("fs");

const filePath = process.argv[2];
if (!filePath) {
    console.error("No file path provided");
    process.exit(1);
}

// Example: just log the file size
fs.stat(filePath, (err, stats) => {
    if (err) {
        console.error("Error reading file:", err);
        process.exit(1);
    }
    console.log(`File size: ${stats.size} bytes`);
});
