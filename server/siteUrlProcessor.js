const puppeteer = require('puppeteer');

async () => {
  const url = process.argv[2]; // Pass URL as CLI argument
  if (!url) {
    console.error(
      "❌ Please provide a URL, e.g., node log-200.js https://example.com"
    );
    process.exit(1);
  }

  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  // Capture all responses
  page.on("response", async (response) => {
    const status = response.status();
    if (status === 200) {
      console.log("✅ 200:", response.url());
    }
  });

  // Go to page and wait for all network activity to settle
  await page.goto(url, { waitUntil: "networkidle0" });

  await browser.close();