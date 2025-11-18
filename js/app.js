// =============================
// 1) Datos base (IVA + estado)
// =============================
const IVA = 22; // Uruguay

// Catálogo se carga asíncronamente desde productos.json
let productos = [];

// Estado del carrito
let carrito = [];

// =============================
// 2) Utilidades de formato / DOM
// =============================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const money = (n) => `$${Number(n).toFixed(2)}`;

// =============================
// 3) Cálculo (puro)
// =============================
function calcularTotales(items) {
  const subtotal = items.reduce((acc, it) => acc + it.precio * it.cantidad, 0);
  const iva = subtotal * (IVA / 100);
  const total = subtotal + iva;
  return { subtotal, iva, total };
}

// =============================
// 4) Storage
// =============================
const STORAGE_KEY = "carrito_tecnologia";

function guardarCarrito() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(carrito));
}

function cargarCarrito() {
  const raw = localStorage.getItem(STORAGE_KEY);
  carrito = raw ? JSON.parse(raw) : [];
}

// =============================
// 5) Carga asíncrona de productos (JSON)
// =============================
async function cargarProductos() {
  try {
    const res = await fetch("./data/productos.json");

    if (!res.ok) {
      throw new Error("No se pudo cargar el catálogo.");
    }

    const data = await res.json();

    if (!Array.isArray(data)) {
      throw new Error("Formato de datos inválido.");
    }

    productos = data;
    renderCatalogo(); // HTML generado desde JS
  } catch (error) {
    const cont = $("#catalogo");
    cont.innerHTML =
      `<p style="color:#b00020;">Error al cargar el catálogo: ${error.message}</p>`;
    feedback("Hubo un problema al cargar el catálogo. Intentalo más tarde.", "error");
  }
}

// =============================
// 6) Render de catálogo y carrito
// =============================
function renderCatalogo() {
  const cont = $("#catalogo");
  cont.innerHTML = "";

  if (productos.length === 0) {
    cont.innerHTML = "<p>No hay productos disponibles.</p>";
    return;
  }

  productos.forEach((p) => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <h3>${p.nombre}</h3>
      <div class="precio">${money(p.precio)}</div>
      <div class="acciones">
        <label>
          Cant.: 
          <input type="number" min="1" value="1" data-qty-input="${p.id}">
        </label>
        <button class="btn primario" data-add="${p.id}">Agregar</button>
      </div>
    `;
    cont.appendChild(card);
  });
}

function renderCarrito() {
  const tbody = $("#carritoBody");
  tbody.innerHTML = "";

  if (carrito.length === 0) {
    $("#mensajes").innerHTML =
      `<span class="mensaje-ok">Tu carrito está vacío. Agregá productos del catálogo.</span>`;
  } else {
    $("#mensajes").textContent = "";
  }

  carrito.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.nombre}</td>
      <td class="num">${money(item.precio)}</td>
      <td class="num">
        <input type="number" min="1" value="${item.cantidad}" data-cant="${item.id}">
      </td>
      <td class="num">${money(item.precio * item.cantidad)}</td>
      <td class="num">
        <button class="btn peligro" title="Eliminar" data-del="${item.id}">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  const { subtotal, iva, total } = calcularTotales(carrito);
  $("#subtotal").textContent = money(subtotal);
  $("#iva").textContent = money(iva);
  $("#total").textContent = money(total);
}

// =============================
// 7) Mutaciones de carrito
// =============================
function agregarAlCarrito(id, cantidad = 1) {
  const prod = productos.find((p) => p.id === id);
  if (!prod) {
    feedback("No se encontró el producto seleccionado.", "error");
    return;
  }

  const ya = carrito.find((i) => i.id === id);
  if (ya) {
    ya.cantidad += cantidad;
  } else {
    carrito.push({ ...prod, cantidad });
  }

  guardarCarrito();
  renderCarrito();
  feedback(`Agregado: ${prod.nombre} x${cantidad}`, "ok");
}

function cambiarCantidad(id, nuevaCant) {
  const it = carrito.find((i) => i.id === id);
  if (!it) return;

  const cant = Number(nuevaCant);
  if (!Number.isInteger(cant) || cant <= 0) {
    feedback("Cantidad inválida (mínimo 1).", "error");
    return;
  }

  it.cantidad = cant;
  guardarCarrito();
  renderCarrito();
}

function eliminarItem(id) {
  carrito = carrito.filter((i) => i.id !== id);
  guardarCarrito();
  renderCarrito();
  feedback("Producto eliminado.", "ok");
}

function vaciarCarrito() {
  carrito = [];
  guardarCarrito();
  renderCarrito();
  feedback("Carrito vaciado.", "ok");
}

// =============================
// 8) Feedback de UI (DOM + SweetAlert2)
// =============================
function feedback(msg, tipo = "ok") {
  const box = $("#mensajes");
  box.innerHTML = `<span class="${tipo === "ok" ? "mensaje-ok" : "mensaje-error"}">${msg}</span>`;

  // Toast con librería externa (reemplazo moderno de alert)
  if (window.Swal) {
    Swal.fire({
      toast: true,
      position: "top-end",
      showConfirmButton: false,
      timer: 2000,
      timerProgressBar: true,
      icon: tipo === "ok" ? "success" : "error",
      title: msg,
    });
  }

  // limpiar mensaje del DOM después de un rato
  setTimeout(() => {
    if (box.textContent === msg) box.textContent = "";
  }, 2500);
}

// =============================
// 9) Checkout asíncrono
// =============================
function precargarFormulario() {
  $("#nombre").value = "Jonathan Silvera";
  $("#email").value = "jona.silvera@gmail.com";
  $("#direccion").value = "Av. De Ejemplo 1234";
  $("#metodoPago").value = "tarjeta";
}

async function finalizarCompra() {
  if (carrito.length === 0) {
    feedback("No tenés productos en el carrito.", "error");
    return;
  }

  const nombre = $("#nombre").value.trim();
  const email = $("#email").value.trim();
  const direccion = $("#direccion").value.trim();
  const metodoPago = $("#metodoPago").value;

  if (!nombre || !email || !direccion) {
    feedback("Completá todos los datos del formulario.", "error");
    return;
  }

  const { total } = calcularTotales(carrito);

  try {
    // 1) Mostrar modal de "procesando tu compra..."
    if (window.Swal) {
      Swal.fire({
        title: "Procesando tu compra...",
        text: "Por favor, esperá un momento.",
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });
    }

    // 2) Simular llamada asíncrona al servidor
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // 3) Cerrar el modal de carga y mostrar el de éxito
    if (window.Swal) {
      Swal.close();

      await Swal.fire({
        icon: "success",
        title: "¡Compra realizada con éxito!",
        html: `
          <p>Gracias <strong>${nombre}</strong> por tu compra.</p>
          <p>Te enviaremos el detalle a <strong>${email}</strong>.</p>
          <p>Total de la compra: <strong>${money(total)}</strong>.</p>
        `,
        confirmButtonText: "Aceptar"
      });
    } else {
      feedback("¡Compra registrada correctamente!", "ok");
    }

    // 4) Limpiar carrito y formulario
    vaciarCarrito();
    precargarFormulario();
  } catch (error) {
    if (window.Swal) {
      Swal.fire({
        icon: "error",
        title: "Error al procesar la compra",
        text: "No se pudo completar la compra. Intentá de nuevo."
      });
    } else {
      feedback("No se pudo completar la compra. Intentá de nuevo.", "error");
    }
  }
}

// =============================
// 10) Eventos (delegación + formulario)
// =============================
function wireEventos() {
  // Catálogo: agregar
  $("#catalogo").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add]");
    if (!btn) return;

    const id = Number(btn.getAttribute("data-add"));
    const qtyInput = document.querySelector(`[data-qty-input="${id}"]`);
    const cant = Number(qtyInput?.value || 1);

    if (!Number.isInteger(cant) || cant <= 0) {
      feedback("Cantidad inválida (mínimo 1).", "error");
      return;
    }

    agregarAlCarrito(id, cant);
  });

  // Carrito: cambiar cantidad / eliminar
  $("#tablaCarrito").addEventListener("input", (e) => {
    const input = e.target.closest("[data-cant]");
    if (!input) return;
    const id = Number(input.getAttribute("data-cant"));
    cambiarCantidad(id, input.value);
  });

  $("#tablaCarrito").addEventListener("click", (e) => {
    const btnDel = e.target.closest("[data-del]");
    if (!btnDel) return;
    const id = Number(btnDel.getAttribute("data-del"));
    eliminarItem(id);
  });

  // Botón vaciar carrito
  $("#btnVaciar").addEventListener("click", () => vaciarCarrito());

  // Formulario de checkout
  $("#formCheckout").addEventListener("submit", (e) => {
    e.preventDefault();
    finalizarCompra();
  });
}

// =============================
// 11) Init
// =============================
async function init() {
  cargarCarrito();
  precargarFormulario();
  await cargarProductos(); // carga asíncrona de datos JSON
  renderCarrito();
  wireEventos();
}

document.addEventListener("DOMContentLoaded", () => {
  init();
});
