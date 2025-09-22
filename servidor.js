// backend/servidor.js
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const mysql = require("mysql");

const app = express();
const PORT = 3000;

// Conexión a MySQL (ajusta user/password si hace falta)
const conexion = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",      // <- pon tu contraseña si la tienes
  database: "biblioteca",
  charset: "utf8mb4"
});

conexion.connect(err => {
  if (err) {
    console.error("❌ Error al conectar a MySQL:", err);
    process.exit(1);
  }
  console.log("✅ Conectado a MySQL (biblioteca)");
});

app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public")); // sirve index.html, estilos.css, script.js

// RUTA: Buscar libros
// GET /buscar?tipo=titulo|autor|codigo&valor=texto
app.get("/buscar", (req, res) => {
  const { tipo, valor } = req.query;
  if (!tipo || !valor) {
    return res.status(400).json({ error: "Faltan parámetros 'tipo' o 'valor'." });
  }

  let columna;
  if (tipo === "titulo") columna = "titulo";
  else if (tipo === "autor") columna = "autor";
  else if (tipo === "codigo") columna = "codigo";
  else return res.status(400).json({ error: "Tipo de búsqueda no válido." });

  const sql = `SELECT id, codigo, titulo, autor, disponible FROM libros WHERE ${columna} LIKE ?`;
  conexion.query(sql, [`%${valor}%`], (err, filas) => {
    if (err) {
      console.error("Error en /buscar:", err);
      return res.status(500).json({ error: "Error en la base de datos." });
    }
    // convertir disponible a booleano para comodidad
    const libros = filas.map(f => ({ ...f, disponible: f.disponible ? true : false }));
    res.json(libros);
  });
});

// RUTA: Registrar préstamo
// POST /prestamo  body: { libro_id: number, dias: number }
app.post("/prestamo", (req, res) => {
  const { libro_id, dias } = req.body;
  if (!libro_id || !dias) return res.status(400).json({ error: "Faltan datos (libro_id o dias)." });

  const diasNum = parseInt(dias, 10);
  if (isNaN(diasNum) || diasNum < 1 || diasNum > 15) {
    return res.status(400).json({ error: "Los días deben estar entre 1 y 15." });
  }

  // Verificar libro y disponibilidad
  conexion.query("SELECT id, titulo, disponible FROM libros WHERE id = ?", [libro_id], (err, filas) => {
    if (err) {
      console.error("Error al consultar libro:", err);
      return res.status(500).json({ error: "Error en la base de datos." });
    }
    if (filas.length === 0) return res.status(404).json({ error: "Libro no encontrado." });

    const libro = filas[0];
    if (!libro.disponible) return res.status(400).json({ error: "El libro no está disponible actualmente." });

    // Calcular fecha de devolución
    const hoy = new Date();
    const fechaPrestamo = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()); // sólo fecha
    const fechaDevolucion = new Date(fechaPrestamo);
    fechaDevolucion.setDate(fechaDevolucion.getDate() + diasNum);

    // Ajustar fin de semana
    if (fechaDevolucion.getDay() === 6) fechaDevolucion.setDate(fechaDevolucion.getDate() + 2);
    if (fechaDevolucion.getDay() === 0) fechaDevolucion.setDate(fechaDevolucion.getDate() + 1);

    const toSqlDate = d => d.toISOString().slice(0,10); // yyyy-mm-dd

    // Insertar préstamo y actualizar disponibilidad (operaciones separadas)
    conexion.query(
      "INSERT INTO prestamos (libro_id, dias, fecha_prestamo, fecha_devolucion) VALUES (?, ?, ?, ?)",
      [libro_id, diasNum, toSqlDate(fechaPrestamo), toSqlDate(fechaDevolucion)],
      (errInsert) => {
        if (errInsert) {
          console.error("Error al insertar préstamo:", errInsert);
          return res.status(500).json({ error: "No se pudo registrar el préstamo." });
        }

        conexion.query("UPDATE libros SET disponible = 0 WHERE id = ?", [libro_id], (errUpd) => {
          if (errUpd) {
            console.error("Error al actualizar libro:", errUpd);
            // No abortamos, pero informamos
          }
          // Devolver título y fecha para que el frontend muestre el mensaje correcto
          res.json({
            mensaje: "Préstamo registrado con éxito",
            fechaDevolucion: toSqlDate(fechaDevolucion),
            titulo: libro.titulo
          });
        });
      }
    );
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor funcionando en http://localhost:${PORT}`);
});
