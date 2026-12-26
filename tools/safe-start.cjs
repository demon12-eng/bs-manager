/* eslint-disable no-console */
// Starts the built app hidden, for a quick check that it runs, without touching the system:
// no link handler is registered, no browser is opened, and every folder it writes to is inside SAFE_START_DIR.
// SAFE_START_SCRIPT can name a file with JavaScript to run in the first window. Its result is printed.
// Saves a screenshot, prints the visible text and exits. Usage: see docs/HANDOFF.md.
const { app, BrowserWindow, shell } = require("electron");
const fs = require("fs");
const path = require("path");

const root = process.env.SAFE_START_DIR;
if (!root) {
    console.error("Set SAFE_START_DIR to an empty folder");
    process.exit(2);
}

for (const name of ["home", "userData", "documents", "desktop", "temp"]) {
    const folder = path.join(root, name);
    fs.mkdirSync(folder, { recursive: true });
    app.setPath(name, folder);
}
app.setAppLogsPath(path.join(root, "logs"));

app.setAsDefaultProtocolClient = protocol => {
    console.log("Blocked registration of", protocol);
    return true;
};
app.removeAsDefaultProtocolClient = () => true;
shell.openExternal = async url => console.log("Blocked opening", url);
BrowserWindow.prototype.show = () => {};

const wait = ms => new Promise(resolve => { setTimeout(resolve, ms); });

setTimeout(async () => {
    if (process.env.SAFE_START_SCRIPT) {
        const script = fs.readFileSync(process.env.SAFE_START_SCRIPT, "utf8");
        const [window] = BrowserWindow.getAllWindows();
        const result = await window.webContents.executeJavaScript(script).catch(error => ({ error: `${error}` }));
        console.log(JSON.stringify(result, null, 1));
        await wait(2000);
    }
    for (const [index, window] of BrowserWindow.getAllWindows().entries()) {
        const image = await window.webContents.capturePage(undefined, { stayHidden: true });
        fs.writeFileSync(path.join(root, `window-${index}.png`), image.toPNG());
        console.log(window.webContents.getURL());
        console.log(await window.webContents.executeJavaScript("document.body.innerText"));
    }
    app.exit(0);
}, Number(process.env.SAFE_START_MS) || 20000);
