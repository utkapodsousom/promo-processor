async function replaceExtensionInHtml(relativePath) {
    console.log('replacing extension in html for ', relativePath);
    return true;
}

async function replaceExtensionInCss(relativePath) {
    console.log('replacing extension in css for ', relativePath);
    return true;
}

module.exports = { replaceExtensionInCss, replaceExtensionInHtml };