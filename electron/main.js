const { app, BrowserWindow, shell } = require("electron");

const DEFAULT_PROD_URL = "https://finpulse-ai-bxas.onrender.com";
const DEFAULT_DEV_URL = "http://localhost:5173";

function getTargetUrl() {
    if (process.env.FINPULSE_URL) {
        return process.env.FINPULSE_URL;
    }
    if (!app.isPackaged && process.env.NODE_ENV === "development") {
        return DEFAULT_DEV_URL;
    }
    return DEFAULT_PROD_URL;
}

function getOfflineHtml(targetUrl, errorDescription) {
    const safeUrl = targetUrl.replace(/"/g, "&quot;");
    const safeErr = String(errorDescription || "Unable to reach server").replace(/</g, "&lt;");
    return `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>FinPulse AI - Connection Error</title>
    <style>
      body { margin: 0; font-family: system-ui, sans-serif; background: #0A0A0A; color: #E5E7EB; display: grid; place-items: center; height: 100vh; }
      .card { max-width: 420px; padding: 32px; border: 1px solid #1F2937; border-radius: 12px; background: #111827; text-align: center; }
      h1 { font-size: 1.25rem; margin: 0 0 8px; }
      p { font-size: 0.9rem; color: #9CA3AF; margin: 0 0 20px; }
      button { background: #2563EB; color: #fff; border: 0; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: 600; }
      button:hover { background: #1D4ED8; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Unable to connect to FinPulse AI</h1>
      <p>${safeErr}</p>
      <button onclick="window.location.href='${safeUrl}'">Retry Connection</button>
    </div>
  </body>
</html>`)}`;
}

function createWindow() {
    const targetUrl = getTargetUrl();
    const win = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 700,
        autoHideMenuBar: true,
        backgroundColor: "#0A0A0A",
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
        }
    });

    win.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith("https://") || url.startsWith("http://")) {
            shell.openExternal(url);
        }
        return { action: "deny" };
    });

    win.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
        if (isMainFrame && errorCode !== -3 && !validatedURL.startsWith("data:")) {
            win.loadURL(getOfflineHtml(targetUrl, errorDescription));
        }
    });

    win.loadURL(targetUrl);
}

app.whenReady().then(() => {
    createWindow();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});