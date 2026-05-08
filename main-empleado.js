// 1. IMPORTACIÓN DE MÓDULOS DE ELECTRON
// 'shell' es clave aquí: permite interactuar con el escritorio (abrir carpetas o links externos).
const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const http = require('http');

let mainWindow; // Referencia global de la ventana principal

// Evitar múltiples instancias
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    app.quit(); // Evita que se abran dos servidores en el mismo puerto (4000).
}

// Funcion verificar servidor
//Intenta conectar con la ruta de Login hasta que el backend esté arriba.
function waitForServer(retries = 20) {
    http.get('http://localhost:4000/empleado/login', res => {
        if (mainWindow) {
            mainWindow.loadURL('http://localhost:4000/empleado/login');
        }
    }).on('error', () => {
        if (retries > 0) {
            setTimeout(() => waitForServer(retries - 1), 500);
        } else {
            console.log("❌ Servidor no respondió");
        }
    });
}

//CONFIGURACIÓN Y LANZAMIENTO DE LA VENTANA
function createWindow() {

    //PASO 1: Inicialización de la ventana nativa
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: true // Permite usar funciones de Node dentro del frontend si fuera necesario
        }
    });

    // PASO 2: Manejador de Ventanas Emergentes (Seguridad y UX)
    // Interceptamos cualquier intento de abrir una nueva ventana (target="_blank" o enlaces externos).
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        // Usamos 'shell.openExternal' para abrir el link en el navegador del sistema operativo.
        shell.openExternal(url);
        // 'deny' evita que Electron cree una ventana blanca vacía dentro de nuestra app.
        return { action: 'deny' };
    });

    // PASO 3: Ejecución del Backend
    // Cargamos el servidor Express (app.js) para que empiece a escuchar en el puerto 4000.
    require(path.join(__dirname, 'app.js'));

    // PASO 4: Espera activa
    // Llamamos a la función para cargar la interfaz una vez el servidor esté listo.
    waitForServer();
}

// Inicia el proceso cuando Electron está listo.
app.whenReady().then(createWindow);