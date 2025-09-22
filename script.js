// public/script.js
const servidor = "http://localhost:3000";

// Buscar libros cuando se presione el botón
document.getElementById("boton-buscar").addEventListener("click", buscarLibros);

async function buscarLibros() {
  const tipo = document.getElementById("tipo-busqueda").value;
  const valor = document.getElementById("termino-busqueda").value.trim();

  if (!valor) {
    document.getElementById("resultados-busqueda").innerHTML = '<p class="book-not-found">Por favor, ingrese un término de búsqueda</p>';
    return;
  }

  try {
    const resp = await fetch(`${servidor}/buscar?tipo=${encodeURIComponent(tipo)}&valor=${encodeURIComponent(valor)}`);
    const libros = await resp.json();

    const resultadosDiv = document.getElementById("resultados-busqueda");
    const selectLibros = document.getElementById("libro-seleccionado");
    selectLibros.innerHTML = '<option value="">-- Seleccione un libro --</option>';

    if (!Array.isArray(libros) || libros.length === 0) {
      resultadosDiv.innerHTML = '<p class="book-not-found">No se encontraron libros.</p>';
      return;
    }

    // Construir tabla
    let html = `<table>
      <thead>
        <tr><th>Código</th><th>Título</th><th>Autor</th><th>Disponibilidad</th></tr>
      </thead>
      <tbody>`;

    libros.forEach(libro => {
      html += `<tr data-id="${libro.id}">
        <td>${escapeHtml(libro.codigo)}</td>
        <td>${escapeHtml(libro.titulo)}</td>
        <td>${escapeHtml(libro.autor)}</td>
        <td class="col-disponibilidad">${libro.disponible ? "Disponible" : "Prestado"}</td>
      </tr>`;

      if (libro.disponible) {
        const opcion = document.createElement("option");
        opcion.value = libro.id; // usamos id aquí
        opcion.textContent = `${libro.titulo} - ${libro.autor} (${libro.codigo})`;
        selectLibros.appendChild(opcion);
      }
    });

    html += `</tbody></table>`;
    resultadosDiv.innerHTML = html;

  } catch (err) {
    console.error("Error al buscar libros:", err);
    document.getElementById("resultados-busqueda").innerHTML = `<p class="book-not-found">Error al buscar libros.</p>`;
  }
}

// Calcular fecha de devolución (botón)
document.getElementById("boton-calcular").addEventListener("click", () => {
  const dias = parseInt(document.getElementById("dias-prestamo").value, 10);
  const mensaje = document.getElementById("mensaje-prestamo");

  if (isNaN(dias) || dias < 1 || dias > 15) {
    mensaje.textContent = "Error: Los días deben ser entre 1 y 15.";
    mensaje.className = "error";
    document.getElementById("fecha-devolucion").value = "";
    return;
  }

  if (!document.getElementById("libro-seleccionado").value) {
    mensaje.textContent = "Error: Debe seleccionar un libro primero.";
    mensaje.className = "error";
    return;
  }

  let fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  if (fecha.getDay() === 6) fecha.setDate(fecha.getDate() + 2);
  if (fecha.getDay() === 0) fecha.setDate(fecha.getDate() + 1);

  document.getElementById("fecha-devolucion").value = fecha.toLocaleDateString("es-ES", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });

  mensaje.textContent = "";
});

// Registrar préstamo (botón)
document.getElementById("boton-prestar").addEventListener("click", async () => {
  const select = document.getElementById("libro-seleccionado");
  const libroId = parseInt(select.value, 10);
  const dias = parseInt(document.getElementById("dias-prestamo").value, 10);
  const mensaje = document.getElementById("mensaje-prestamo");

  if (!libroId) {
    mensaje.textContent = "Error: Debe seleccionar un libro.";
    mensaje.className = "error";
    return;
  }
  if (isNaN(dias) || dias < 1 || dias > 15) {
    mensaje.textContent = "Error: Días inválidos.";
    mensaje.className = "error";
    return;
  }

  try {
    const resp = await fetch(`${servidor}/prestamo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ libro_id: libroId, dias })
    });
    const data = await resp.json();

    if (data.error) {
      mensaje.textContent = data.error;
      mensaje.className = "error";
      return;
    }

    // formatear fecha recibida (YYYY-MM-DD)
    const fechaDev = new Date(data.fechaDevolucion + "T00:00:00");
    const fechaFormateada = fechaDev.toLocaleDateString("es-ES", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });

    mensaje.innerHTML = `Préstamo registrado con éxito. Debe devolver "<strong>${escapeHtml(data.titulo)}</strong>" el ${escapeHtml(fechaFormateada)}.`;
    mensaje.className = "success";

    // actualizar UI: marcar como prestado en la tabla y quitar opción del select
    marcarComoPrestado(libroId);

    // limpiar selección y fecha
    select.value = "";
    document.getElementById("fecha-devolucion").value = "";

  } catch (err) {
    console.error("Error al registrar préstamo:", err);
    mensaje.textContent = "Error al registrar el préstamo.";
    mensaje.className = "error";
  }
});

// util: marcar como prestado en la tabla y quitar del select
function marcarComoPrestado(idLibro) {
  const fila = document.querySelector(`#resultados-busqueda tr[data-id="${idLibro}"]`);
  if (fila) {
    const td = fila.querySelector(".col-disponibilidad");
    if (td) td.textContent = "Prestado";
  }
  const select = document.getElementById("libro-seleccionado");
  const opciones = Array.from(select.options);
  opciones.forEach(opt => {
    if (parseInt(opt.value, 10) === idLibro) opt.remove();
  });
}

// util: escapar HTML
function escapeHtml(text) {
  if (text === null || text === undefined) return "";
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
