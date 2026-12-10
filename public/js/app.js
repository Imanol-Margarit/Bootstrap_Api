// Crea un elemento HTML
function crear(tag, clase = '', texto = '') {
    const el = document.createElement(tag);
    if (clase) el.className = clase;
    if (texto) el.textContent = texto;
    return el;
}

// Crea un botón y le añade los datos
function crearBoton(texto, data = {}, clase = '') {
    const b = crear('button', clase, texto);
    Object.assign(b.dataset, data);
    return b;
}

const valorFamilia = API.familias();

// Pinta un botón por cada familia
async function mostrarFamilias() {
    const contFamilia = document.querySelector('#familias');
    let valores;

    try {
        const familias = await valorFamilia;
        valores = Object.values(familias);
        contFamilia.textContent = '';
    } catch {
        contFamilia.textContent = 'No se han podido cargar las familias.';
        return;
    }

    valores.forEach((refFam) => {
        const button = document.createElement('button');
        contFamilia.appendChild(button);
        button.textContent = refFam.descripcion.replace(/^\d+ /, '');
        button.dataset.refFam = refFam.refFamilia;
    });
}

// Un listener para todos los botones de familia
document.querySelector('#familias').addEventListener('click', (event) => {
    if (event.target.tagName === 'BUTTON') {
        mostrarSubfamilias(event.target.dataset.refFam);
    }
});

// Pinta los botones de subfamilia de la familia
async function mostrarSubfamilias(cod) {
    const contSubFamilia = document.querySelector('#subfamilias');
    const contProductos = document.querySelector('#productos');
    let valores;
    let subfamilia;
    contProductos.textContent = '';

    try {
        const familias = await valorFamilia;
        valores = Object.values(familias);
        subfamilia = valores.find((fam) => fam.refFamilia === cod);
        contSubFamilia.textContent = '';
        if (!subfamilia) return;
    } catch {
        contSubFamilia.textContent = 'No se han podido cargar las subfamilias.';
        return;
    }

    subfamilia.subfamilias.forEach((refSubFam) => {
        const button = document.createElement('button');
        contSubFamilia.appendChild(button);
        button.textContent = refSubFam.descripcion.replace(/^\d+ /, '');
        button.dataset.refSubFam = refSubFam.refsubfamilia;
    });
}

// Al pulsar una subfamilia se cargan sus productos
document.querySelector('#subfamilias').addEventListener('click', (event) => {
    if (event.target.tagName === 'BUTTON') {
        mostrarSubProductos(event.target.dataset.refSubFam);
    }
});

// Pinta una tarjeta por cada producto
async function mostrarSubProductos(cod) {
    subfamiliaActual = cod;
    const contProductos = document.querySelector('#productos');
    let valores;

    try {
        const productos = await API.productosEnSubfamilia(cod);
        valores = Object.values(productos);
        contProductos.textContent = '';
        if (valores.length === 0) {
            contProductos.textContent = 'No hay productos.';
            return;
        }
    } catch {
        contProductos.textContent = 'No se han podido cargar los productos.';
        return;
    }

    valores.forEach((refProds) => {
        const prod = document.createElement('div');
        contProductos.appendChild(prod);
        prod.className = 'card';
        const img = document.createElement('img');
        prod.appendChild(img);
        img.src = refProds.img_ppal_min;
        const parrafo = document.createElement('p');
        prod.appendChild(parrafo);
        parrafo.textContent = refProds.descripcion.replace(/^\d+ /, '');
        prod.dataset.refProd = refProds.refProducto;
    });
}

let artProd;
let imgFicha;
let subfamiliaActual;
let tallaElegida = null;
let colorElegido = null;
let hayColores = false;
let articuloElegido = null;

// Abre la ficha de un producto
async function mostrarProducto(cod) {
    const cont = document.querySelector('#productos');
    cont.textContent = '';
    tallaElegida = null;
    colorElegido = null;
    imgFicha = null;
    articuloElegido = null;

    cont.appendChild(crearBoton('Volver', {}, 'volver'));

    try {
        const prod = await API.producto(cod);
        const codigos = Object.values(prod.refArticulosHijos || {});

        if (codigos.length === 0) {
            cont.appendChild(crear('p', '', 'No hay artículos de este producto.'));
            return;
        }

        artProd = await Promise.all(codigos.map(c => API.articulo(c)));
        hayColores = Array.isArray(prod.colores) && prod.colores.length > 0;

        const ficha = crear('div', 'ficha');
        ficha.appendChild(crear('h2', '', prod.descripcion));

        if (prod.imagenes?.[1]) {
            imgFicha = crear('img');
            imgFicha.src = prod.imagenes[1].url_med;
            ficha.appendChild(imgFicha);
        }

        // Un botón por talla
        const contTallas = crear('div', 'opciones tallas');
        prod.tallas?.forEach(t =>
            contTallas.appendChild(crearBoton(t.descTalla, { refTalla: t.refTalla }))
        );
        ficha.appendChild(contTallas);

        // Un botón por color
        if (hayColores) {
            const contColores = crear('div', 'opciones colores');
            prod.colores.forEach(c =>
                contColores.appendChild(crearBoton(c.descColor, {
                    refColor: c.refColor,
                    img: c.imagenes?.[1]?.url_med ?? ''
                }))
            );
            ficha.appendChild(contColores);
        }

        const acciones = crear('div', 'acciones');
        acciones.appendChild(crear('div', 'info'));
        acciones.appendChild(crearBoton('Añadir al carrito', {}, 'anadir'));
        ficha.appendChild(acciones);

        if (prod.descripcionLarga) {
            const detalle = crear('div', 'detalle');
            detalle.innerHTML = prod.descripcionLarga;
            ficha.appendChild(detalle);
        }

        cont.appendChild(ficha);
        actualizarSeleccion();
    } catch {
        cont.appendChild(crear('p', '', 'No se ha podido cargar el producto.'));
    }
}

// Actualiza botones, precio, stock y botón de añadir
function actualizarSeleccion() {
    document.querySelectorAll('.tallas button').forEach((btn) => {
        const t = btn.dataset.refTalla;
        const existe = artProd.some(a =>
            a.refTalla === t && (!colorElegido || a.refColor === colorElegido));
        btn.disabled = !existe;
        btn.classList.toggle('activa', t === tallaElegida);
    });

    document.querySelectorAll('.colores button').forEach((btn) => {
        const c = btn.dataset.refColor;
        const existe = artProd.some(a =>
            a.refColor === c && (!tallaElegida || a.refTalla === tallaElegida));
        btn.disabled = !existe;
        btn.classList.toggle('activa', c === colorElegido);
    });

    // Precio, stock y botón de añadir
    const info = document.querySelector('.info');
    const boton = document.querySelector('.anadir');
    if (!info || !boton) return;

    articuloElegido = null;
    boton.disabled = true;

    // Hasta que no haya talla y color no se puede añadir
    if (!tallaElegida || (hayColores && !colorElegido)) {
        info.textContent = hayColores ? 'Elige talla y color.' : 'Elige una talla.';
        return;
    }

    const art = artProd.find(a =>
        a.refTalla === tallaElegida && (!hayColores || a.refColor === colorElegido));

    if (!art) {
        info.textContent = 'Esta combinación no está disponible.';
        return;
    }

    const stock = Number(art.disponible);
    let textoStock;
    if (stock === 0) textoStock = 'Sin stock';
    else if (stock >= 25) textoStock = 'Disponible';
    else textoStock = `Últimas ${stock} unidades`;

    info.textContent = `${art.pvp.toFixed(2)} € · ${textoStock}`;

    articuloElegido = { ...art, stock };
    boton.disabled = stock === 0;
}

// Un solo listener para todo lo que hay dentro de #productos
document.querySelector('#productos').addEventListener('click', (event) => {
    const btn = event.target.closest('button');

    if (btn && btn.classList.contains('volver')) {
        if (subfamiliaActual) mostrarSubProductos(subfamiliaActual);
        return;
    }

    if (btn && btn.dataset.refTalla) {
        const t = btn.dataset.refTalla;
        // Si se pulsa la talla que ya estaba elegida, se deselecciona
        tallaElegida = (tallaElegida === t) ? null : t;
        actualizarSeleccion();
        return;
    }

    if (btn && btn.dataset.refColor) {
        const c = btn.dataset.refColor;
        colorElegido = (colorElegido === c) ? null : c;
        // Al elegir un color se cambia la imagen por la de ese color
        if (colorElegido && btn.dataset.img && imgFicha) {
            imgFicha.src = btn.dataset.img;
        }
        actualizarSeleccion();
        return;
    }

    if (btn && btn.classList.contains('anadir')) {
        if (articuloElegido) anadirAlCarrito(articuloElegido);
        return;
    }

    const tarjeta = event.target.closest('.card');
    if (tarjeta) mostrarProducto(tarjeta.dataset.refProd);
});

document.querySelector('#carrito').addEventListener('click', () => {
    document.querySelector('#panel-usuario').classList.add('oculto');
    pintarCarrito();
    document.querySelector('#panel-carrito').classList.toggle('oculto');
});

document.querySelector('#cerrar-carrito').addEventListener('click', () => {
    document.querySelector('#panel-carrito').classList.add('oculto');
});

document.querySelector('#lineas-carrito').addEventListener('click', (event) => {
    const papelera = event.target.closest('.papelera');
    if (papelera) eliminarDelCarrito(papelera.dataset.ref);
});

document.querySelector('#finalizar-compra').addEventListener('click', async () => {
    const mensaje = document.querySelector('#mensaje-carrito');
    const boton = document.querySelector('#finalizar-compra');
    mensaje.textContent = '';
    mensaje.className = '';

    if (leerCarrito().length === 0) {
        mensaje.textContent = 'El carrito está vacío.';
        return;
    }

    if (!usuarioActual()) {
        mensaje.textContent = 'Tienes que iniciar sesión para finalizar la compra.';
        return;
    }

    boton.disabled = true;
    try {
        const pedido = await finalizarCompra();
        mensaje.className = 'correcto';
        mensaje.textContent = `¡Pedido realizado! Total: ${pedido.total.toFixed(2)} €`;
    } catch (err) {
        mensaje.textContent = err.message;
    }
    boton.disabled = false;
});

let modoRegistro = false;

// Texto del botón de la cabecera
function actualizarBotonUsuario() {
    const u = usuarioActual();
    document.querySelector('#usuario').textContent = u ? `Hola, ${u.nombre}` : 'Iniciar sesión';
}

// Qué se ve dentro del panel según haya sesión o no
function pintarPanelUsuario() {
    const u = usuarioActual();
    const form = document.querySelector('#form-usuario');
    const sesion = document.querySelector('#sesion-abierta');

    document.querySelector('#mensaje-usuario').textContent = '';

    if (u) {
        form.classList.add('oculto');
        sesion.classList.remove('oculto');
        document.querySelector('#titulo-usuario').textContent = 'Tu cuenta';
        document.querySelector('#saludo').textContent = `Has iniciado sesión como ${u.nombre} (${u.email}).`;
        pintarPedidos();
        return;
    }

    form.classList.remove('oculto');
    sesion.classList.add('oculto');
    document.querySelector('#campo-nombre').classList.toggle('oculto', !modoRegistro);
    document.querySelector('#titulo-usuario').textContent = modoRegistro ? 'Crear cuenta' : 'Iniciar sesión';
    document.querySelector('#enviar-usuario').textContent = modoRegistro ? 'Registrarse' : 'Entrar';
    document.querySelector('#texto-cambio').textContent = modoRegistro ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?';
    document.querySelector('#cambio-modo').textContent = modoRegistro ? 'Inicia sesión' : 'Regístrate';
}

// Pide al servidor los pedidos del usuario y los pinta
async function pintarPedidos() {
    const lista = document.querySelector('#lista-pedidos');
    lista.textContent = 'Cargando...';

    try {
        const pedidos = await leerPedidos();
        lista.textContent = '';

        if (pedidos.length === 0) {
            lista.appendChild(crear('p', 'sin-pedidos', 'Todavía no has hecho ningún pedido.'));
            return;
        }

        pedidos.forEach(p => {
            const caja = crear('details', 'pedido');

            const fecha = new Date(p.fecha).toLocaleDateString('es-ES', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
            caja.appendChild(crear('summary', '', `${fecha} · ${p.total.toFixed(2)} €`));

            p.lineas.forEach(l => {
                caja.appendChild(crear('p', 'linea-pedido',
                    `${l.cantidad} × ${l.descripcion} (${l.descTalla}, ${l.descColor}) · ${l.subtotal.toFixed(2)} €`));
            });

            lista.appendChild(caja);
        });
    } catch (err) {
        lista.textContent = err.message;
    }
}

document.querySelector('#usuario').addEventListener('click', () => {
    document.querySelector('#panel-carrito').classList.add('oculto');
    pintarPanelUsuario();
    document.querySelector('#panel-usuario').classList.toggle('oculto');
});

document.querySelector('#cerrar-usuario').addEventListener('click', () => {
    document.querySelector('#panel-usuario').classList.add('oculto');
});

document.querySelector('#cambio-modo').addEventListener('click', () => {
    modoRegistro = !modoRegistro;
    pintarPanelUsuario();
});

document.querySelector('#form-usuario').addEventListener('submit', async (event) => {
    event.preventDefault();
    const datos = new FormData(event.target);
    const email = datos.get('email');
    const password = datos.get('password');
    const boton = document.querySelector('#enviar-usuario');

    boton.disabled = true;
    const resultado = modoRegistro
        ? await registrar(datos.get('nombre'), email, password)
        : await iniciarSesion(email, password);
    boton.disabled = false;

    if (!resultado.ok) {
        document.querySelector('#mensaje-usuario').textContent = resultado.error;
        return;
    }

    event.target.reset();
    modoRegistro = false;
    actualizarBotonUsuario();
    pintarPanelUsuario();
});

// Cerrar sesión
document.querySelector('#boton-cerrar-sesion').addEventListener('click', async () => {
    await cerrarSesion();
    actualizarBotonUsuario();
    pintarPanelUsuario();
});

comprobarSesion().then(actualizarBotonUsuario);
mostrarFamilias();
