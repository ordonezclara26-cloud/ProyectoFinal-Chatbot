const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const { Server } = require('socket.io');
const session = require('express-session');
const path = require('path');
const fs = require('fs');

const io = new Server(server);
const PORT = 4000;


// CONFIGURACIÓN DE VISTAS
app.set('view engine', 'ejs');

//  Detecta si la app está corriendo como un ejecutable (.exe) o en desarrollo
const isProd = !!process.resourcesPath;

// views
const viewsPath = isProd
    ? path.join(process.resourcesPath, 'views')
    : path.join(__dirname, 'views');

app.set('views', viewsPath);

// --- CONFIGURACIÓN DE ARCHIVOS ESTÁTICOS ---
const publicPath = isProd
    ? path.join(process.resourcesPath, 'public')
    : path.join(__dirname, 'public');

app.use(express.static(publicPath));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// --- CONFIGURACION DE SESIONES ---
app.use(session({
    secret: 'secreto123',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,
        maxAge: 1000 * 60 * 60
    }
}));


// --- GESTIÓN DE SUBIDAS (UPLOADS) ---
const uploadsPath = isProd
    ? path.join(process.resourcesPath, 'uploads')
    : path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
    console.log("📁 carpeta uploads creada");
}

app.use('/uploads', express.static(uploadsPath));


// --- RUTAS ---
app.use('/', require('./routes/cliente'));
app.use('/empleado', require('./routes/empleado'));


// Compartimos la instancia de Socket.io para usarla dentro de las rutas si es necesario
app.set('io', io);


// --- LÓGICA DE COMUNICACIÓN EN TIEMPO REAL (SOCKET.IO) ---
io.on("connection", (socket) => {

    console.log(" Cliente conectado");

    // El empleado se une a un canal para recibir notificaciones de nuevos chats
    socket.join("global_empleado");

    // El cliente se une a una sala privada basada en el ID del chat
    socket.on("joinChat", (chatId) => {
        socket.join("chat_" + chatId);
        console.log(" Unido a chat:", chatId);
    });

    socket.on("disconnect", () => {
        console.log(" Cliente desconectado");
    });

});


// SERVER
// El check de global._serverStarted evita que Electron reinicie el servidor doblemente
if (!global._serverStarted) {
    global._serverStarted = true;

    server.listen(PORT, () => {
        console.log(` Servidor corriendo en http://localhost:${PORT}`);
    });
}