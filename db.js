const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Detector de entorno: Verifica si la app está instalada o en desarrollo
const isPackaged = process.env.NODE_ENV === 'production' || process.resourcesPath;

// Definir ruta
let dbPath;

if (process.resourcesPath) {
    // Si es un .exe, guarda la base de datos en la carpeta de recursos del programa
    dbPath = path.join(process.resourcesPath, 'data.sqlite');
} else {
    // Si es desarrollo, la guarda en la carpeta actual del proyecto
    dbPath = path.join(__dirname, 'data.sqlite');
}

console.log("📂 DB PATH:", dbPath);

// --- CONEXIÓN ---
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error(" Error SQLite:", err);
    } else {
        console.log(" SQLite conectado");
    }
});

// --- ADAPTADOR TIPO MYSQL ---
// En este bloque SQLite usa .all() para leer y .run() para escribir.
// Esta función unifica todo en .query() para que no se tenga que pensar cuál usar.
db.query = (sql, params, callback) => {

    // Si no se envía parámetros, ajusta la función automáticamente
    if (typeof params === 'function') {
        callback = params;
        params = [];
    }

    const tipo = (sql || '').trim().toUpperCase();

    // Si la consulta empieza con SELECT, usa el método de lectura (.all)
    if (tipo.startsWith("SELECT")) {

        db.all(sql, params, (err, rows) => {
            if (err) {
                console.error(" SELECT ERROR:", err, "QUERY:", sql);
                if (callback) return callback(err, []);
                return;
            }

            if (callback) callback(null, rows);
        });

    } else {

        // Si es INSERT, UPDATE o DELETE, usa el método de escritura (.run)
        db.run(sql, params, function(err) {
            if (err) {
                console.error(" RUN ERROR:", err, "QUERY:", sql);
                if (callback) return callback(err);
                return;
            }

            // Devuelve información útil como el ID del registro creado
            if (callback) {
                callback(null, {
                    insertId: this.lastID,
                    changes: this.changes
                });
            }
        });
    }
};

module.exports = db;