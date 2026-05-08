const { app, BrowserWindow } = require('electron');
const path = require('path');

// Iniciar el servidor
require('./app'); // app.js

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800
    });

    win.loadURL('http://localhost:4000');
}

app.whenReady().then(createWindow);