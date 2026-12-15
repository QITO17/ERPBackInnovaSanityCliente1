'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { permisosDeRutas } = require('../scripts/auditar-permisos');

test('los permisos de rutas son únicos y tienen nombres técnicos válidos', () => {
  const permisos = permisosDeRutas();
  assert.ok(permisos.length > 0);
  assert.equal(new Set(permisos).size, permisos.length);
  assert.equal(new Set(permisos.map((nombre) => nombre.toLowerCase())).size, permisos.length);
  assert.ok(permisos.includes('Inventario.Ver'));
  for (const nombre of permisos) {
    assert.match(nombre, /^[A-Za-z_]+(?:\.[A-Za-z_]+)+$/);
  }
});

test('unidades de medida exige un permiso por cada operación CRUD', () => {
  const ruta = fs.readFileSync(
    path.resolve(__dirname, '../routes/recepcion/unidadMedida.routes.js'),
    'utf8',
  );
  for (const accion of ['Ver', 'Crear', 'Editar', 'Eliminar']) {
    assert.match(ruta, new RegExp(`permiso\\('UnidadMedida\\.${accion}'\\)`));
  }
});

test('la migración de sincronización usa el mismo inventario que las rutas', () => {
  const migracion = fs.readFileSync(
    path.resolve(__dirname, '../database/migrations/20261215000001-sincronizar-permisos-rutas.js'),
    'utf8',
  );
  assert.match(migracion, /permisosDeRutas/);
  assert.match(migracion, /DELETE FROM permissions WHERE nombre NOT IN/);
});
