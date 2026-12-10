const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ESTELA_CLI = process.env.ESTELA_CLI || '003328';
const ESTELA_APIKEY = process.env.ESTELA_APIKEY || '453971e94725572b4d171a6805d1fb95';
const RUTA_BD = path.join(__dirname, 'data', 'db.json');

function leerBD() {
    try {
        return JSON.parse(fs.readFileSync(RUTA_BD, 'utf8'));
    } catch {
        return { usuarios: [], sesiones: {}, pedidos: [] };
    }
}

function guardarBD(bd) {
    fs.mkdirSync(path.dirname(RUTA_BD), { recursive: true });
    fs.writeFileSync(RUTA_BD, JSON.stringify(bd, null, 2));
}

function cifrar(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verificar(password, guardado) {
    const [salt, hash] = guardado.split(':');
    const prueba = crypto.scryptSync(password, salt, 64);
    return crypto.timingSafeEqual(prueba, Buffer.from(hash, 'hex'));
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const RECURSOS_PERMITIDOS =
    /^(familias|stocks|productosEnSubfamilia\/[A-Za-z0-9]+|producto\/[A-Za-z0-9]+|articulo\/[0-9]+)$/;

async function llamarEstela(recurso, webp = false) {
    let url = `https://www.es-tela.com/api/?r=es/${recurso}&cli=${ESTELA_CLI}&apikey=${ESTELA_APIKEY}`;
    if (webp) url += '&tipoimg=webp';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`ES-TELA ha respondido ${res.status}`);
    return res.json();
}

app.get(/^\/api\/estela\/(.+)$/, async (req, res) => {
    const recurso = req.params[0];
    if (!RECURSOS_PERMITIDOS.test(recurso)) {
        return res.status(400).json({ error: 'Petición no válida.' });
    }
    try {
        res.json(await llamarEstela(recurso, req.query.tipoimg === 'webp'));
    } catch {
        res.status(502).json({ error: 'No se ha podido conectar con la API.' });
    }
});

function usuarioPublico(u) {
    return { nombre: u.nombre, email: u.email };
}

function crearSesion(bd, email) {
    const token = crypto.randomBytes(32).toString('hex');
    bd.sesiones[token] = { email, creada: new Date().toISOString() };
    return token;
}

function requerirSesion(req, res, next) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/, '');
    const bd = leerBD();
    const sesion = token && bd.sesiones[token];
    const usuario = sesion && bd.usuarios.find(u => u.email === sesion.email);
    if (!usuario) {
        return res.status(401).json({ error: 'Tienes que iniciar sesión.' });
    }
    req.usuario = usuario;
    req.token = token;
    next();
}

app.post('/api/registro', (req, res) => {
    const nombre = String(req.body.nombre || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!nombre) return res.status(400).json({ error: 'Escribe tu nombre.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'El email no es válido.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    const bd = leerBD();
    if (bd.usuarios.some(u => u.email === email)) {
        return res.status(409).json({ error: 'Ya existe una cuenta con este email.' });
    }

    const usuario = { nombre, email, password: cifrar(password), creado: new Date().toISOString() };
    bd.usuarios.push(usuario);
    const token = crearSesion(bd, email);
    guardarBD(bd);

    res.status(201).json({ token, usuario: usuarioPublico(usuario) });
});

app.post('/api/login', (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const bd = leerBD();
    const usuario = bd.usuarios.find(u => u.email === email);
    if (!usuario || !verificar(password, usuario.password)) {
        return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
    }

    const token = crearSesion(bd, email);
    guardarBD(bd);
    res.json({ token, usuario: usuarioPublico(usuario) });
});

app.post('/api/logout', requerirSesion, (req, res) => {
    const bd = leerBD();
    delete bd.sesiones[req.token];
    guardarBD(bd);
    res.json({ ok: true });
});

app.get('/api/yo', requerirSesion, (req, res) => {
    res.json({ usuario: usuarioPublico(req.usuario) });
});

app.post('/api/pedidos', requerirSesion, async (req, res) => {
    const lineas = Array.isArray(req.body.lineas) ? req.body.lineas : [];
    if (lineas.length === 0) {
        return res.status(400).json({ error: 'El carrito está vacío.' });
    }

    try {
        const detalle = [];
        for (const linea of lineas) {
            const ref = String(linea.refArticulo || '');
            const cantidad = Number(linea.cantidad);
            if (!/^[0-9]+$/.test(ref) || !Number.isInteger(cantidad) || cantidad < 1) {
                return res.status(400).json({ error: 'Hay una línea del carrito que no es válida.' });
            }

            const art = await llamarEstela(`articulo/${ref}`);
            const stock = Number(art.disponible);
            const nombre = `${art.descripcion} (${art.descTalla}, ${art.descColor})`;

            if (stock === 0) {
                return res.status(409).json({ error: `${nombre} ya no tiene stock.` });
            }
            if (stock < 25 && cantidad > stock) {
                return res.status(409).json({ error: `De ${nombre} solo quedan ${stock} unidades.` });
            }

            const pvp = Number(art.pvp);
            detalle.push({
                refArticulo: ref,
                descripcion: art.descripcion,
                descTalla: art.descTalla,
                descColor: art.descColor,
                pvp,
                cantidad,
                subtotal: Math.round(pvp * cantidad * 100) / 100
            });
        }

        const total = Math.round(detalle.reduce((s, d) => s + d.subtotal, 0) * 100) / 100;
        const pedido = {
            id: crypto.randomUUID(),
            email: req.usuario.email,
            fecha: new Date().toISOString(),
            lineas: detalle,
            total
        };

        const bd = leerBD();
        bd.pedidos.push(pedido);
        guardarBD(bd);

        res.status(201).json({ pedido });
    } catch {
        res.status(502).json({ error: 'No se ha podido comprobar el stock con la API.' });
    }
});

app.get('/api/pedidos', requerirSesion, (req, res) => {
    const bd = leerBD();
    const pedidos = bd.pedidos
        .filter(p => p.email === req.usuario.email)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
    res.json({ pedidos });
});

app.listen(PORT, () => {
    console.log(`Servidor en marcha: http://localhost:${PORT}`);
});
