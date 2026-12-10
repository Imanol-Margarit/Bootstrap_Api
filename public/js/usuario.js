const CLAVE_TOKEN = 'token';

let usuarioConectado = null;

function tokenSesion() {
    return localStorage.getItem(CLAVE_TOKEN);
}

// fetch al servidor con el token, si lo hay
async function llamarServidor(ruta, opciones = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = tokenSesion();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(ruta, { ...opciones, headers });
    const datos = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(datos.error || 'Error del servidor.');
    return datos;
}

// el servidor ya devuelve un token, así que queda con la sesión iniciada
async function registrar(nombre, email, password) {
    try {
        const datos = await llamarServidor('/api/registro', {
            method: 'POST',
            body: JSON.stringify({ nombre, email, password })
        });
        localStorage.setItem(CLAVE_TOKEN, datos.token);
        usuarioConectado = datos.usuario;
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err.message };
    }
}

// Inicia sesión y guarda el token
async function iniciarSesion(email, password) {
    try {
        const datos = await llamarServidor('/api/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        localStorage.setItem(CLAVE_TOKEN, datos.token);
        usuarioConectado = datos.usuario;
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err.message };
    }
}

// Cierra la sesión en el servidor y borra el token del navegador
async function cerrarSesion() {
    try {
        await llamarServidor('/api/logout', { method: 'POST' });
    } catch {
    }
    localStorage.removeItem(CLAVE_TOKEN);
    usuarioConectado = null;
}

// Si hay token, pregunta al servidor quién es
async function comprobarSesion() {
    if (!tokenSesion()) return null;
    try {
        const datos = await llamarServidor('/api/yo');
        usuarioConectado = datos.usuario;
    } catch {
        localStorage.removeItem(CLAVE_TOKEN);
        usuarioConectado = null;
    }
    return usuarioConectado;
}

// Devuelve el historial de pedidos del usuario conectado
async function leerPedidos() {
    const datos = await llamarServidor('/api/pedidos');
    return datos.pedidos;
}

function usuarioActual() {
    return usuarioConectado;
}
