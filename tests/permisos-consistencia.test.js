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
  assert.match(migracion, /ON CONFLICT \(nombre\) DO UPDATE/);
});

test('Recepción usa endpoints contextuales sin abrir los CRUD de catálogos', () => {
  const ruta = fs.readFileSync(
    path.resolve(__dirname, '../routes/recepcion/recepcion.routes.js'),
    'utf8',
  );
  for (const referencia of [
    'proveedores',
    'productos',
    'unidades-medida',
    'vehiculos',
    'bodegas',
    'lugares-area',
    'categorias-producto',
  ]) {
    assert.match(ruta, new RegExp(`'/referencias/${referencia}'`));
  }
  assert.match(
    ruta,
    /const permisoReferencias = permiso\('Recepcion\.Ver', 'Recepcion\.Crear', 'Recepcion\.Editar'\)/,
  );

  const proveedores = fs.readFileSync(
    path.resolve(__dirname, '../routes/recepcion/proveedor.routes.js'),
    'utf8',
  );
  assert.match(proveedores, /router\.get\('\/', permiso\('Proveedores\.Ver'\)/);
  assert.doesNotMatch(proveedores, /Recepcion\.Referencias\.Ver/);
});

test('cada dependencia transversal usa permisos del módulo consumidor', () => {
  const casos = [
    ['recepcion/producto.routes.js', "permiso('Productos.Ver', 'Productos.Crear', 'Productos.Editar')"],
    ['recepcion/vehiculos.routes.js', "permiso('Vehiculos.Ver', 'Vehiculos.Crear', 'Vehiculos.Editar')"],
    ['usuario.routes.js', "permiso('Usuarios.Ver', 'Usuarios.Crear', 'Usuarios.Editar')"],
  ];
  for (const [archivo, politica] of casos) {
    const ruta = fs.readFileSync(path.resolve(__dirname, '../routes', archivo), 'utf8');
    assert.ok(ruta.includes(politica));
  }
});

test('los permisos internos forman parte del catálogo aunque no sean middleware de ruta', () => {
  const permisos = permisosDeRutas();
  assert.ok(permisos.includes('produccion.cambiar_bodega_destino'));
});

test('cerrar una acción correctiva no queda solo con autenticación', () => {
  const ruta = fs.readFileSync(
    path.resolve(__dirname, '../routes/calidad/index.js'),
    'utf8',
  );
  assert.match(
    ruta,
    /'\/acciones-correctivas\/:id\/cerrar',[\s\S]*?permiso\('acciones_correctivas\.editar'\)/,
  );
});

test('la migración restaurativa no elimina permisos ni asignaciones', () => {
  const migracion = fs.readFileSync(
    path.resolve(__dirname, '../database/migrations/20261216000002-restaurar-permisos-internos.js'),
    'utf8',
  );
  assert.match(migracion, /permissions_obsoletos_backup_20261215/);
  assert.doesNotMatch(migracion, /DELETE FROM (?:permissions|role_permissions)/);
});

test('la sincronización de permisos pendiente es aditiva y no revoca roles', () => {
  const contenido = fs.readFileSync(
    path.join(__dirname, '../database/migrations/20261215000001-sincronizar-permisos-rutas.js'),
    'utf8',
  );
  const up = contenido.slice(contenido.indexOf('async up'), contenido.indexOf('async down'));
  assert.doesNotMatch(up, /DELETE\s+FROM\s+role_permissions/i);
  assert.doesNotMatch(up, /DELETE\s+FROM\s+permissions/i);
});

test('Fórmulas de producción tiene permiso de lectura independiente', () => {
  const ruta = fs.readFileSync(
    path.resolve(__dirname, '../routes/produccion/index.js'),
    'utf8',
  );
  assert.match(ruta, /formulas\/catalogos', permiso\('produccion\.formulas\.ver'\)/);
  assert.match(
    ruta,
    /formulas\/producto\/:productoTerminadoId'[^]*?permiso\('produccion\.formulas\.ver'\)/,
  );
  const migracion = fs.readFileSync(
    path.resolve(__dirname, '../database/migrations/20261218000001-permiso-formulas-produccion.js'),
    'utf8',
  );
  assert.match(migracion, /anterior\.nombre='produccion\.ver'/);
  assert.match(migracion, /nuevo\.nombre='produccion\.formulas\.ver'/);
});

test('los submenús de Calidad tienen permisos de lectura independientes', () => {
  const ruta = fs.readFileSync(path.resolve(__dirname, '../routes/calidad/index.js'), 'utf8');
  assert.match(ruta, /calidad\.configuracion\.ver/);
  assert.match(ruta, /calidad\.formatos\.ver/);
  assert.doesNotMatch(ruta, /permiso\('calidad\.ver'\)/);
  const migracion = fs.readFileSync(
    path.resolve(__dirname, '../database/migrations/20261218000002-permisos-submenus-calidad.js'),
    'utf8',
  );
  assert.match(migracion, /anterior\.nombre='calidad\.ver'/);
  assert.match(migracion, /calidad\.configuracion\.ver/);
  assert.match(migracion, /calidad\.formatos\.ver/);
});
