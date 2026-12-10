// Las llamadas pasan por nuestro servidor (server.js), que añade el cliente y la apikey.
const API = {
    BASE: '/api/estela/',

    async get(recurso, webp = false) {
        const url = `${this.BASE}${recurso}${webp ? '?tipoimg=webp' : ''}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Error ${res.status} en ${recurso}`);
        return res.json();
    },

    // Atajos para cada recurso de la API
    familias() { return this.get('familias'); },
    productosEnSubfamilia(cod) { return this.get(`productosEnSubfamilia/${cod}`, true); },
    producto(cod) { return this.get(`producto/${cod}`, true); },
    articulo(id) { return this.get(`articulo/${id}`, true); },
    stocks() { return this.get('stocks'); }
};
