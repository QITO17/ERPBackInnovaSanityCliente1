'use strict';

// Permisos evaluados dentro de una operación ya protegida. Deben declararse
// aquí porque no aparecen como middleware literal de una ruta.
const permisosInternos = Object.freeze([
  'produccion.cambiar_bodega_destino',
]);

const patronPermiso = /^[A-Za-z_]+(?:\.[A-Za-z_]+)+$/;

const describirPermiso = (nombre) => {
  const partes = nombre.split('.');
  return Object.freeze({
    nombre,
    modulo: partes[0],
    recurso: partes.length > 2 ? partes.slice(1, -1).join('.') : partes[0],
    accion: partes.at(-1),
  });
};

module.exports = { permisosInternos, patronPermiso, describirPermiso };
