'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { InspectorInspeccion } = require('../models');
const acceso = require('../services/calidad/acceso-inspeccion.service');

const peticion = (permisos = [], usuarioId = 'usuario-1') => ({
  permisos,
  usuario: { id: usuarioId },
  params: { id: 'inspeccion-1' },
});

test('inspector asignado tiene acceso y el no asignado no lo tiene', async (t) => {
  t.mock.method(InspectorInspeccion, 'findOne', async ({ where }) =>
    where.usuarioId === 'asignado' ? { id: 'asignacion-1' } : null);

  assert.equal(await acceso.tieneAcceso(peticion([], 'asignado'), 'inspeccion-1'), true);
  assert.equal(await acceso.tieneAcceso(peticion([], 'otro'), 'inspeccion-1'), false);
});

test('ver inspecciones no concede alcance global, supervisar sí', async (t) => {
  let consultas = 0;
  t.mock.method(InspectorInspeccion, 'findOne', async () => {
    consultas += 1;
    return null;
  });

  assert.equal(await acceso.tieneAcceso(peticion(['inspecciones.ver']), 'inspeccion-1'), false);
  assert.equal(
    await acceso.tieneAcceso(peticion(['inspecciones.supervisar']), 'inspeccion-1'),
    true,
  );
  assert.equal(consultas, 1);
});

test('listados de inspectores filtran en base de datos; supervisores no', () => {
  const normal = acceso.includeAsignaciones(peticion([], 'inspector-7'));
  const supervisor = acceso.includeAsignaciones(peticion(['inspecciones.supervisar']));

  assert.equal(normal.length, 2);
  assert.equal(normal[1].as, 'alcanceInspector');
  assert.deepEqual(normal[1].where, { fechaRetiro: null, usuarioId: 'inspector-7' });
  assert.equal(normal[1].required, true);
  assert.equal(supervisor.length, 1);
});

test('una asignación retirada deja de autorizar inmediatamente', async (t) => {
  let activa = true;
  t.mock.method(InspectorInspeccion, 'findOne', async () => activa ? { id: 'asignacion-1' } : null);
  const req = peticion([], 'inspector-1');

  assert.equal(await acceso.tieneAcceso(req, 'inspeccion-1'), true);
  activa = false;
  assert.equal(await acceso.tieneAcceso(req, 'inspeccion-1'), false);
});

test('el middleware oculta con 404 una inspección ajena', async (t) => {
  t.mock.method(InspectorInspeccion, 'findOne', async () => null);
  const estado = {};
  const res = {
    status(codigo) { estado.codigo = codigo; return this; },
    json(body) { estado.body = body; return this; },
  };
  let continuo = false;
  await acceso.exigirAcceso(peticion(), res, () => { continuo = true; });

  assert.equal(continuo, false);
  assert.equal(estado.codigo, 404);
  assert.match(JSON.stringify(estado.body), /no encontrada/i);
});

test('todas las operaciones directas de una inspección exigen alcance de registro', () => {
  const rutas = fs.readFileSync(path.join(__dirname, '../routes/calidad/index.js'), 'utf8');
  for (const sufijo of [
    'completa',
    'respuestas',
    'respuestas-checklist',
    'completar',
    'cerrar',
  ]) {
    const inicio = rutas.indexOf(`'/inspecciones/:id/${sufijo}'`);
    assert.ok(inicio >= 0, `falta la ruta ${sufijo}`);
    assert.match(
      rutas.slice(inicio, inicio + 400),
      /accesoInspeccion\.exigirAcceso/,
      `${sufijo} debe validar la asignación antes del controlador`,
    );
  }
});

test('la migración conserva auditoría y no asigna usuarios arbitrarios', () => {
  const migracion = fs.readFileSync(
    path.join(__dirname, '../database/migrations/20261216000003-asignar-inspectores-inspecciones.js'),
    'utf8',
  );
  assert.match(migracion, /fecha_retiro/);
  assert.match(migracion, /retirado_por/);
  assert.match(migracion, /INNER JOIN usuarios u ON u\.id=i\.iniciada_por AND u\.estado=true/);
  assert.doesNotMatch(migracion, /CROSS JOIN usuarios/);
  assert.match(migracion, /Administrador/);
});
