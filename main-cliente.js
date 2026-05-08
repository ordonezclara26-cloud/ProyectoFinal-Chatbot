// IMPORTACIÓN DE MÓDULOS NATIVOS
// 'app' controla el ciclo de vida de la aplicación, 'BrowserWindow' crea las ventanas.
const { app, BrowserWindow } = require('electron');
const path = require('path'); // Manejo de rutas de archivos
const http = require('http'); // Protocolo para verificar el estado del servidor

let mainWindow; // Variable global para evitar que la ventana se cierre por el recolector de basura

// PROTOCOLO DE INSTANCIA ÚNICA
// Este bloque evita que el usuario abra la aplicación varias veces simultáneamente.
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) app.quit();


 //FUNCIÓN DE ESPERA ACTIVA
 //Dado que el servidor Node.js tarda unos milisegundos en arrancar,
 //esta función intenta "conectarse" hasta que el servidor responde.
function waitForServer(retries = 20) {
  // Intenta hacer una petición GET al localhost (puerto 4000)
  http.get('http://localhost:4000/', () => {
    // Si hay éxito, cargamos la URL en la ventana de Electron
    if (mainWindow) mainWindow.loadURL('http://localhost:4000/');
  }).on('error', () => {
    if (retries > 0) {
      setTimeout(() => waitForServer(retries - 1), 500);
    } else {
      console.log('❌ Servidor no respondió');
    }
  });
}

 //CREACIÓN DE LA VENTANA PRINCIPAL
function createWindow() {
  // Esto vincula el backend con el contenedor de escritorio.
  require(path.join(__dirname, 'app.js'));

  // Configuración de la ventana nativa
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800
  });

  // Iniciamos la verificación del servidor
  waitForServer();
}

// INICIO DE LA APLICACIÓN
// Cuando Electron termina de inicializarse, ejecuta la creación de la ventana.
app.whenReady().then(createWindow);