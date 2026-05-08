const express = require('express');
const router = express.Router();
const db = require('../db');
const multer = require('multer');
router.use(express.json());
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

// --- CONFIGURACIÓN DE CARPETA UPLOADS (MODO ELECTRON) ---
const uploadPath = app.isPackaged
    ? path.join(process.resourcesPath, 'uploads')
    : path.join(__dirname, '..', 'uploads');

// Asegurar que exista
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

// --- CONFIGURACIÓN DE SUBIDA DE ARCHIVOS (MULTER) ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadPath),
    filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});

const upload = multer({
    storage,
    limits: { fileSize: 200 * 1024 * 1024 } // Límite de 200MB por archivo
});


// --- RUTA 1: MOSTRAR LA VISTA DEL CHAT ---
router.get('/', (req, res) => {

    const chat_id = req.query.chat_id;

    if (!chat_id) {
        return res.render('cliente', { mensajes: [], chat_id: null });
    }

    // Si ya hay un chat_id, cargamos el historial de mensajes de la DB
    db.query(
        "SELECT * FROM mensajes WHERE chat_id = ? ORDER BY fecha ASC",
        [chat_id],
        (err, resultados) => {

            if (err) return res.send("Error cargando mensajes");

            res.render('cliente', { mensajes: resultados, chat_id });
        }
    );
});


// --- RUTA 2: PROCESAR MENSAJES DE TEXTO ---
router.post('/mensaje', (req, res) => {

    const { mensaje, chat_id, depto } = req.body;
    const io = req.app.get('io');

    if (!mensaje) return res.send("Mensaje vacío");

    if (mensaje === "reset") {
        return res.redirect('/');
    }

    // Lógica de navegación por opciones (1, 2, 3)
    let departamento = null;
    if (mensaje === "1") departamento = "servicios";
    if (mensaje === "2") departamento = "soporte";
    if (mensaje === "3") departamento = "gerencia";


    // CASO A: SI ES UN CHAT NUEVO (No hay chat_id)
    if (!chat_id) {
    if (mensaje === "1" || mensaje === "2" || mensaje === "3") {
        return res.redirect('/');
    }

    // Limpiamos el nombre del cliente del mensaje recibido
    let partes = mensaje.split(" - ");
    let nombreCliente = "";

    if (partes.length >= 2) {
        nombreCliente = partes[1].trim();
    } else {
        nombreCliente = mensaje.trim();
    }

    const nuevoChat = {
        cliente_nombre: nombreCliente,
        telefono: "N/A",
        departamento: depto || "soporte",
        estado: "pendiente"
    };

    // Creamos el chat en la base de datos
    db.query(
        "INSERT INTO chats (cliente_nombre, telefono, departamento, estado) VALUES (?, ?, ?, ?)",
        [nuevoChat.cliente_nombre, nuevoChat.telefono, nuevoChat.departamento, nuevoChat.estado],
        (err, result) => {

            if (err) return res.send("Error creando chat");

            const chatId = result.insertId;
            const codigo = String(chatId).padStart(5, '0');

            const mensajeSistema = mensaje;

            // Guardamos el mensaje de bienvenida/sistema
            db.query(
                "INSERT INTO mensajes (chat_id, emisor, mensaje) VALUES (?, 'sistema', ?)",
                [chatId, mensajeSistema]
            );

            // Notificamos por Sockets al cliente y a los empleados en tiempo real
            io.to("chat_" + chatId).emit("nuevoMensaje", {
                chat_id: chatId,
                emisor: "sistema",
                mensaje: mensajeSistema
            });

            // Empleado
            io.to("global_empleado").emit("nuevoMensaje", {
                chat_id: chatId,
                emisor: "sistema",
                mensaje: mensajeSistema
            });

            return res.json({ chat_id: chatId });
        }
    );
    return;
}


    // CASO B: CAMBIO DE DEPARTAMENTO (Si el usuario elige una opción numérica)
    if (departamento) {

        db.query(
            "UPDATE chats SET departamento = ? WHERE id = ?",
            [departamento, chat_id],
            (err) => {

                if (err) return res.send("Error actualizando departamento");

                const codigo = String(chat_id).padStart(5, '0');

                const mensajeSistema = mensaje;

                db.query(
                    "INSERT INTO mensajes (chat_id, emisor, mensaje) VALUES (?, 'sistema', ?)",
                    [chat_id, mensajeSistema]
                );

                io.to("chat_" + chat_id).emit("nuevoMensaje", {
                    chat_id,
                    emisor: "sistema",
                    mensaje: mensajeSistema
                });

                // empleados también (AGREGADO)
                io.to("global_empleado").emit("nuevoMensaje", {
                    chat_id,
                    emisor: "sistema",
                    mensaje: mensajeSistema
                });

                return res.json({ chat_id: chat_id });
            }
        );

        return;
    }


    // CASO C: MENSAJE NORMAL DEL CLIENTE
    db.query(
        "INSERT INTO mensajes (chat_id, emisor, mensaje, visto) VALUES (?, 'cliente', ?, 0)",
        [chat_id, mensaje],
        (err) => {

            if (err) return res.send("Error guardando mensaje");

            // Marcamos el chat como pendiente para que el empleado sepa que hay novedades
            db.query(
                "UPDATE chats SET estado = 'pendiente' WHERE id = ?",
                [chat_id]
            );

            // cliente
            io.to("chat_" + chat_id).emit("nuevoMensaje", {
                chat_id,
                emisor: "cliente",
                mensaje
            });

            // empleados
            io.to("global_empleado").emit("nuevoMensaje", {
                chat_id,
                emisor: "cliente",
                mensaje
            });

            return res.json({ chat_id: chat_id });
        }
    );

});


// --- RUTA 3: SUBIDA DE ARCHIVOS ---
router.post('/archivo', upload.single('archivo'), (req, res) => {

    const { chat_id } = req.body;
    const io = req.app.get('io');

    if (!req.file) return res.sendStatus(400);

    const ruta = '/uploads/' + req.file.filename;

        db.query(
            "INSERT INTO mensajes (chat_id, emisor, mensaje) VALUES (?, 'cliente', ?)",
        [chat_id, ruta],
        () => {

            // Enviamos la ruta del archivo (imagen/doc) por Socket para que se vea al instante
            io.to("chat_" + chat_id).emit("nuevoMensaje", {
                chat_id,
                emisor: "cliente",
                mensaje: ruta
            });

            // Empleados
            io.to("global_empleado").emit("nuevoMensaje", {
                chat_id,
                emisor: "cliente",
                mensaje: ruta
            });

            return res.json({ chat_id: chat_id });
        }
    );
});

module.exports = router;