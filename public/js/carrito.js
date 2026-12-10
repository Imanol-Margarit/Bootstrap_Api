const CLAVE_CARRITO = 'carrito';

// Devuelve el carrito guardado
function leerCarrito() {
    const guardado = localStorage.getItem(CLAVE_CARRITO);
    return guardado === null ? [] : JSON.parse(guardado);
}

// Guarda el carrito completo
function guardarCarrito(carrito) {
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
}

// Envía el carrito al servidor
async function finalizarCompra() {
    const lineas = leerCarrito().map(art => ({
        refArticulo: art.refArticulo,
        cantidad: art.cantidad
    }));

    const datos = await llamarServidor('/api/pedidos', {
        method: 'POST',
        body: JSON.stringify({ lineas })
    });

    guardarCarrito([]);
    actualizarContador();
    pintarCarrito();
    return datos.pedido;
}

// Actualiza el número sumando las cantidades
function actualizarContador() {
    const total = leerCarrito().reduce((suma, art) => suma + art.cantidad, 0);
    document.querySelector('#carrito').textContent = `Carrito (${total})`;
}

// Añade un artículo 
function anadirAlCarrito(art) {
    const carrito = leerCarrito();
    const encontrado = carrito.find(ca => ca.refArticulo === art.refArticulo);

    if (!encontrado) {
        carrito.push({ ...art, cantidad: 1 });
    } else if (encontrado.cantidad < art.stock) {
        encontrado.cantidad += 1;
    }

    guardarCarrito(carrito);
    actualizarContador();
}

// Pinta las líneas del carrito y el total
function pintarCarrito() {
    const lineas = document.querySelector('#lineas-carrito');
    lineas.textContent = '';

    leerCarrito().forEach(art => {
        const fila = document.createElement('div');
        fila.className = 'linea-carrito';

        const url = art.imagenes?.[1]?.url_min ?? art.imagenes?.[1]?.url_med;
        if (url) {
            const img = document.createElement('img');
            img.src = url;
            img.alt = art.descripcion;
            fila.appendChild(img);
        }

        const datos = document.createElement('div');
        datos.className = 'datos-carrito';

        const nombre = document.createElement('p');
        nombre.className = 'nombre';
        nombre.textContent = art.descripcion.replace(/^\d+ /, '');
        datos.appendChild(nombre);

        const caracteristicas = [
            `Talla: ${art.descTalla}`,
            `Color: ${art.descColor}`,
            `Cantidad: ${art.cantidad}`,
            `Subtotal: ${(art.pvp * art.cantidad).toFixed(2)} €`
        ];

        caracteristicas.forEach(texto => {
            const linea = document.createElement('p');
            linea.className = 'caracteristica';
            linea.textContent = texto;
            datos.appendChild(linea);
        });
        fila.appendChild(datos);

        const papelera = document.createElement('button');
        papelera.className = 'papelera';
        papelera.textContent = '🗑';
        papelera.title = 'Eliminar';
        // Guarda la referencia para borrar al pulsar la papelera
        papelera.dataset.ref = art.refArticulo;
        fila.appendChild(papelera);

        lineas.appendChild(fila);
    });

    const total = leerCarrito().reduce((suma, art) => suma + art.pvp * art.cantidad, 0);
    document.querySelector('#total-carrito').textContent = `Total: ${total.toFixed(2)} €`;
}

function eliminarDelCarrito(refArticulo) {
    const carrito = leerCarrito().filter(art => art.refArticulo !== refArticulo);
    guardarCarrito(carrito);
    actualizarContador();
    pintarCarrito();
}

actualizarContador();