const test = require('node:test');
const assert = require('node:assert/strict');
const { resumirCalidad } = require('../services/produccion/estado-calidad.service');

test('la liberación exige todos los formatos y todas las solicitudes e inspecciones cerradas', () => {
  const formatos = [{ id: 'a' }, { id: 'b' }];
  const cerrada = { id: 'i', estado: 'CERRADA', version: { formatoCalidadId: 'a' } };
  assert.equal(resumirCalidad([], [], []).estado, 'NO_REQUIERE');
  assert.equal(resumirCalidad(formatos, [], []).estado, 'PENDIENTE');
  assert.equal(resumirCalidad(formatos, [], [{ inspeccionId: null }]).estado, 'SOLICITADA');
  assert.equal(resumirCalidad(formatos, [cerrada], []).liberada, false);
  const todas = [cerrada, { ...cerrada, id: 'j', version: { formatoCalidadId: 'b' } }];
  assert.equal(resumirCalidad(formatos, todas, []).estado, 'LIBERADA');
  for (const estado of ['BORRADOR', 'EN_PROCESO', 'PENDIENTE_ACCION', 'CERRADA_INCOMPLETA']) {
    assert.equal(resumirCalidad(formatos, [...todas, { ...cerrada, estado }], []).liberada, false);
  }
  assert.equal(resumirCalidad(formatos, todas, [{ inspeccionId: null }]).liberada, false);
});

test('PCC puede consultar y solicitar sin permisos de Calidad, pero no puede atender inspecciones', () => {
  function ejecutar(router, path, method, permisos) {
    const route = router.stack.find((l) => l.route?.path === path && l.route.methods[method]).route;
    let permitido = false,
      status;
    route.stack[0].handle(
      { permisos },
      {
        status(s) {
          status = s;
          return this;
        },
        json() {},
      },
      () => {
        permitido = true;
      },
    );
    return { permitido, status };
  }
  const pcc = require('../routes/produccion');
  const calidad = require('../routes/calidad');
  const permisos = ['produccion.control.ver'];
  assert.equal(ejecutar(pcc, '/control/ordenes/:ordenId/calidad', 'get', permisos).permitido, true);
  assert.equal(
    ejecutar(pcc, '/control/ordenes/:ordenId/calidad/solicitudes', 'post', permisos).permitido,
    true,
  );
  assert.equal(
    ejecutar(calidad, '/produccion/solicitudes/:solicitudId/atender', 'post', permisos).status,
    403,
  );
  assert.equal(
    ejecutar(calidad, '/produccion/solicitudes/:solicitudId/atender', 'post', [
      'inspecciones.crear',
    ]).permitido,
    true,
  );
  for (const [path, method] of [
    ['/inspecciones', 'get'],
    ['/inspecciones', 'post'],
    ['/inspecciones/:id/completa', 'get'],
    ['/inspecciones/:id/respuestas', 'post'],
    ['/inspecciones/:id/respuestas-checklist', 'post'],
    ['/inspecciones/:id/completar', 'post'],
    ['/inspecciones/:id/cerrar', 'post'],
  ]) {
    assert.equal(ejecutar(calidad, path, method, permisos).status, 403, path);
    assert.equal(ejecutar(calidad, path, method, [...permisos, 'calidad.ver']).status, 403, path);
  }
  assert.equal(ejecutar(calidad, '/inspecciones/:id/cerrar', 'post', ['inspecciones.ver', 'inspecciones.editar']).status, 403);
  assert.equal(ejecutar(calidad, '/inspecciones/:id/cerrar', 'post', ['inspecciones.cerrar']).permitido, true);
});

test('HTTP autenticado: Jefe de planta puede solicitar desde PCC, pero Calidad responde 403', async (t) => {
  const express = require('express');
  const jwt = require('jsonwebtoken');
  const models = require('../models');
  const auth = require('../middleware/auth');
  const pcc = require('../routes/produccion');
  const calidad = require('../routes/calidad');
  const usuarioId = '00000000-0000-4000-8000-000000000001';
  const rolId = '00000000-0000-4000-8000-000000000002';
  const ordenId = '00000000-0000-4000-8000-000000000003';
  const formatoId = '00000000-0000-4000-8000-000000000004';
  // Mismos permisos activos que se verificaron en el rol el 14 de diciembre de 2026.
  const permisos = [
    'Inventario.Ver', 'produccion.cambiar_bodega_destino', 'produccion.cerrar',
    'produccion.control.editar', 'produccion.control.ver', 'produccion.crear',
    'produccion.editar', 'produccion.mermas.registrar', 'produccion.orden.cancelar', 'produccion.ver',
  ];
  const secretoAnterior = process.env.JWT_SECRET;
  const secretoPrueba = 'secreto-exclusivo-de-pruebas-locales-jefe-planta';
  process.env.JWT_SECRET = secretoPrueba;
  t.after(() => {
    if (secretoAnterior === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = secretoAnterior;
    auth.limpiarCachePermisos();
  });
  auth.limpiarCachePermisos();
  t.mock.method(models.Usuario, 'findByPk', async (id) => id === usuarioId ? {
    id, estado: true, rol: { id: rolId, nombre: 'Jefe de planta', estado: true },
  } : null);
  t.mock.method(models.Permiso, 'findAll', async () => permisos.map(nombre => ({ nombre })));

  let solicitudesRecibidas = 0;
  const rutaSolicitud = pcc.stack.find(l =>
    l.route?.path === '/control/ordenes/:ordenId/calidad/solicitudes',
  ).route;
  // Se comprueban autenticación, permisos y validación reales; no se escriben órdenes ni solicitudes.
  t.mock.method(rutaSolicitud.stack.at(-1), 'handle', (req, res) => {
    solicitudesRecibidas++;
    assert.equal(req.usuario.id, usuarioId);
    assert.equal(req.usuario.rol.nombre, 'Jefe de planta');
    assert.equal(req.params.ordenId, ordenId);
    assert.equal(req.body.formatoId, formatoId);
    res.json({ success: true, message: 'Solicitud autorizada desde PCC' });
  });
  const app = express();
  app.use(express.json());
  app.use('/api/produccion', pcc);
  app.use('/api/calidad', calidad);
  const servidor = await new Promise(resolve => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
  t.after(() => new Promise((resolve, reject) => servidor.close(error => error ? reject(error) : resolve())));
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  const token = jwt.sign({ id: usuarioId }, secretoPrueba, { expiresIn: '1m' });
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const solicitud = await fetch(`${base}/produccion/control/ordenes/${ordenId}/calidad/solicitudes`, {
    method: 'POST', headers, body: JSON.stringify({ formatoId, productoId: null }),
  });
  assert.equal(solicitud.status, 200);
  assert.equal((await solicitud.json()).success, true);
  assert.equal(solicitudesRecibidas, 1);
  for (const [metodo, ruta] of [
    ['GET', '/calidad/formatos'],
    ['GET', '/calidad/inspecciones'],
    ['GET', `/calidad/inspecciones/${ordenId}/completa`],
    ['POST', `/calidad/inspecciones/${ordenId}/respuestas`],
    ['POST', `/calidad/inspecciones/${ordenId}/cerrar`],
    ['POST', `/calidad/produccion/solicitudes/${ordenId}/atender`],
  ]) {
    const respuesta = await fetch(`${base}${ruta}`, { method: metodo, headers });
    assert.equal(respuesta.status, 403, `${metodo} ${ruta}`);
    assert.match((await respuesta.json()).message, /permisos/);
  }
  const sinSesion = await fetch(`${base}/produccion/control/ordenes/${ordenId}/calidad/solicitudes`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ formatoId }),
  });
  assert.equal(sinSesion.status, 401);
  assert.equal(solicitudesRecibidas, 1);
});

test('Inventarios confirma salidas y resuelve solicitudes, sin poder crear, editar ni cerrar OP/OS', () => {
  const produccion = require('../routes/produccion');
  const solicitudes = require('../routes/produccion/solicitudes-mp.routes');
  const permisos = ['Inventario.Ver', 'produccion.ver', 'produccion.confirmar_salida_mp', 'produccion.cambiar_bodega_destino'];
  const permitido = (router, path, method) => {
    const ruta = router.stack.find(l => l.route?.path === path && l.route.methods[method]).route;
    let autorizado = false, status;
    ruta.stack[0].handle({ permisos }, { status(s) { status = s; return this; }, json() {} }, () => { autorizado = true; });
    return { autorizado, status };
  };
  assert.equal(permitido(produccion, '/ordenes/:id/confirmar-salida-mp', 'post').autorizado, true);
  assert.equal(permitido(solicitudes, '/solicitudes-mp', 'get').autorizado, true);
  assert.equal(permitido(solicitudes, '/solicitudes-mp/:solicitudId/resolver', 'post').autorizado, true);
  for (const [path, method] of [
    ['/ordenes', 'post'], ['/ordenes/:id', 'put'], ['/ordenes/:id', 'delete'],
    ['/ordenes/:id/simular', 'post'], ['/ordenes/:id/cancelar', 'patch'],
    ['/control/ordenes/:id/cerrar', 'post'],
  ]) {
    assert.equal(permitido(produccion, path, method).status, 403, `${method} ${path}`);
  }
});
