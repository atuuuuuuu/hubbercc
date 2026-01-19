const { app, BrowserWindow, Tray, Menu, nativeImage, shell, session } = require('electron');
const path = require('path');

let mainWindow;
let tray;

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.setSkipTaskbar(false);
      mainWindow.focus();
    }
  });

  function createWindow() {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 720,
      title: "Hubber",
      icon: path.join(__dirname, 'icon.ico'),
      backgroundColor: '#1e1f22',
      show: false,
      autoHideMenuBar: true,
      skipTaskbar: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: false,
        spellcheck: true,
        preload: path.join(__dirname, 'preload.js'),
        partition: 'persist:hubber_clean_session'
      }
    });

    mainWindow.webContents.on('dom-ready', () => {
      mainWindow.webContents.executeJavaScript(`
        Object.defineProperty(navigator, 'webdriver', {
          get: () => undefined
        });
      `);
    });

    mainWindow.loadURL('https://hubber.cc', {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });

    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
      mainWindow.setSkipTaskbar(false);
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://hubber.cc') || url.startsWith('https://www.hubber.cc')) {
        return { action: 'allow' };
      }
      shell.openExternal(url);
      return { action: 'deny' };
    });

    mainWindow.on('close', (event) => {
      if (!app.isQuiting) {
        event.preventDefault();
        mainWindow.hide();
      }
    });
  }

  function createTray() {
    const iconPath = path.join(__dirname, 'icon.ico');
    const icon = nativeImage.createFromPath(iconPath);
    tray = new Tray(icon);

    const contextMenu = Menu.buildFromTemplate([
      { label: 'Show Hubber', click: () => {
          mainWindow.show();
          mainWindow.setSkipTaskbar(false);
      }},
      { type: 'separator' },
      { label: 'Quit Hubber', click: () => {
          app.isQuiting = true;
          app.quit();
      }}
    ]);

    tray.setToolTip('Hubber');
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
        mainWindow.show();
        mainWindow.setSkipTaskbar(false);
    });
  }

  app.disableHardwareAcceleration(); //thisll do for now

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId("com.hubber.cc");
    }

    const filter = {
      urls: ['*://hubber.cc/*', '*://*.hubber.cc/*']
    };

    session.defaultSession.webRequest.onBeforeSendHeaders(filter, (details, callback) => {
      details.requestHeaders['Origin'] = 'https://hubber.cc';
      details.requestHeaders['Referer'] = 'https://hubber.cc/';
      details.requestHeaders['Accept-Language'] = 'en-US,en;q=0.9';
      callback({ requestHeaders: details.requestHeaders });
    });

    createWindow();
    createTray();
  });
}