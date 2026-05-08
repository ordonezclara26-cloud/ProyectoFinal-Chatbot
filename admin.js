const express = require('express');
const app = express();
const path = require('path');
const db = require('./db'); // Importa la conexión a la base de datos (MySQL/MariaDB)

// --- CONFIGURACIÓN DE VISTAS ---
app.set('view engine', 'ejs'); // Define EJS como el motor para renderizar el HTML
app.set('views', path.join(__dirname, 'views')); // Indica que las carpetas de vistas están en /views

// --- MIDDLEWARES ---
app.use(express.urlencoded({ extended: true })); // Permite procesar datos enviados desde formularios HTML
app.use(express.static('public')); // Sirve archivos estáticos (CSS, imágenes, JS cliente)

// --- RUTAS DE NAVEGACIÓN ---

// Ruta raíz: Muestra la pantalla de inicio de sesión
app.get('/', (req, res) => {
    res.render('login', { error: null });
});

// Lógica de Autenticación y Control de Roles
app.post('/empleado/login', (req, res) => {
    const { username, password } = req.body;

    const sql = "SELECT * FROM usuarios WHERE username = ? AND password = ?";

    db.query(sql, [username, password], (err, results) => {
        if (err) return res.send("Error en servidor");

        if (results.length > 0) {
            const user = results[0];

            // Filtro de seguridad: Solo permite el paso si el rol es 'admin'
            if (user.rol === 'admin') {
                res.redirect('/dashboard');
            } else {
                res.render('login', { error: 'No es admin' });
            }

        } else {
            res.render('login', { error: 'Datos incorrectos' });
        }
    });
});

// Vista del panel principal (Dashboard)
app.get('/dashboard', (req, res) => {
    res.send("Bienvenido empleado");
});

// Ruta para el formulario de nuevo usuario
app.get('/empleado/usuarios/nuevo2', (req, res) => {
    res.send("Nuevo usuario");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Admin corriendo"));