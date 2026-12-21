'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../models');
const asignacion = require('../services/calidad/asignacion-formato.service');
const resumen = require('../controllers/calidad/resumen-cierre.controller');
const transaction = { LOCK: { UPDATE: 'UPDATE' } };
const peticion = (permisos = [], id = 'ana') => ({ permisos, usuario: { id } });
const respuesta = () => ({
  set() {},
  status(code) {
    this.code = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('editar cronograma no concede asignación y los usuarios duplicados se rechazan', async () => {
  await assert.rejects(
    asignacion.reemplazar(peticion(['calidad.editar']), 'f', ['ana'], transaction),
    (e) => e.status === 403,
  );
  await assert.rejects(
    asignacion.reemplazar(peticion(['inspecciones.asignar']), 'f', ['ana', 'ana'], transaction),
    (e) => e.status === 422,
  );
});

test('la asignación se retira con auditoría y no cambia responsables de inspecciones existentes', async (t) => {
  t.mock.method(models.FormatoCalidad, 'findByPk', async () => ({ id: 'f' }));
  t.mock.method(models.Usuario, 'findAll', async () => [{ id: 'nuevo' }]);
  let retiro, creada;
  t.mock.method(models.InspectorFormato, 'findAll', async () => [
    {
      usuarioId: 'anterior',
      update: async (values) => {
        retiro = values;
      },
    },
  ]);
  t.mock.method(models.InspectorFormato, 'create', async (values) => {
    creada = values;
  });
  t.mock.method(models.InspectorInspeccion, 'bulkCreate', () => {
    assert.fail('Los históricos no se reasignan');
  });
  await asignacion.reemplazar(
    peticion(['inspecciones.asignar'], 'supervisor'),
    'f',
    ['nuevo'],
    transaction,
  );
  assert.equal(retiro.retiradoPor, 'supervisor');
  assert.ok(retiro.fechaRetiro instanceof Date);
  assert.equal(creada.formatoCalidadId, 'f');
  assert.equal(creada.usuarioId, 'nuevo');
});

test('un usuario inactivo no puede agregarse como responsable del formato', async (t) => {
  t.mock.method(models.FormatoCalidad, 'findByPk', async () => ({ id: 'f' }));
  t.mock.method(models.Usuario, 'findAll', async () => []);
  await assert.rejects(
    asignacion.reemplazar(peticion(['inspecciones.asignar']), 'f', ['inactivo'], transaction),
    (e) => e.status === 422,
  );
});

test('guardar cronograma con asignación no autorizada revierte la transacción completa', async (t) => {
  const controller = require('../controllers/calidad/programacion-formato.controller');
  let confirmado = false,
    revertido = false;
  t.mock.method(models.sequelize, 'transaction', async () => ({
    ...transaction,
    commit: async () => {
      confirmado = true;
    },
    rollback: async () => {
      revertido = true;
    },
  }));
  t.mock.method(models.ProgramacionFormato, 'findByPk', async () => ({
    formatoCalidadId: 'f',
    fechaInicio: '2026-12-20',
    fechaFin: null,
    update: async () => {},
  }));
  let error;
  await controller.actualizar(
    { ...peticion(['calidad.editar']), params: { id: 'p' }, body: { usuarioIds: ['ana'] } },
    respuesta(),
    (e) => {
      error = e;
    },
  );
  assert.equal(error.status, 403);
  assert.equal(confirmado, false);
  assert.equal(revertido, true);
});

test('el formato limita el inicio y sus responsables se copian también a inspecciones no programadas', async (t) => {
  t.mock.method(models.FormatoCalidad, 'findByPk', async () => ({ id: 'f' }));
  t.mock.method(models.InspectorFormato, 'findAll', async () => [
    { usuarioId: 'ana', inspector: { estado: true } },
  ]);
  await asignacion.validarInicio(peticion([], 'ana'), 'f', transaction);
  await assert.rejects(
    asignacion.validarInicio(peticion([], 'otro'), 'f', transaction),
    (e) => e.status === 403,
  );
  await asignacion.validarInicio(peticion(['inspecciones.supervisar'], 'edison'), 'f', transaction);
  let snapshot;
  t.mock.method(models.InspectorInspeccion, 'bulkCreate', async (values) => {
    snapshot = values;
  });
  await asignacion.asignarInspeccion('inspeccion-manual', 'f', 'edison', transaction);
  assert.equal(snapshot[0].usuarioId, 'ana');
  assert.equal(snapshot[0].inspeccionId, 'inspeccion-manual');
  assert.equal(snapshot[0].asignadoPor, 'edison');
});

test('formatos sin asignación conservan al iniciador como responsable', async (t) => {
  t.mock.method(models.InspectorFormato, 'findAll', async () => []);
  let snapshot;
  t.mock.method(models.InspectorInspeccion, 'bulkCreate', async (values) => {
    snapshot = values;
  });
  await asignacion.asignarInspeccion('i', 'f', 'creador', transaction);
  assert.equal(snapshot[0].usuarioId, 'creador');
});

test('el panel de cierres aplica asignación, muestra responsables y no concede permiso de cierre', async (t) => {
  let consulta;
  t.mock.method(models.Inspeccion, 'findAndCountAll', async (options) => {
    consulta = options;
    return {
      count: 1,
      rows: [
        {
          id: 'i',
          estado: 'PENDIENTE_ACCION',
          fechaInspeccion: '2026-12-10',
          version: { formato: { nombre: 'BPH y EPP' } },
          asignacionesInspectores: [{ usuarioId: 'ana', inspector: { nombre: 'Ana' } }],
        },
      ],
    };
  });
  for (const [model, method] of [
    [models.CampoFormato, 'findAll'],
    [models.RespuestaInspeccion, 'findAll'],
    [models.ElementoChecklist, 'findAll'],
    [models.RespuestaElementoChecklist, 'findAll'],
  ])
    t.mock.method(model, method, async () => []);
  t.mock.method(models.Desviacion, 'count', async () => 0);
  t.mock.method(models.AccionCorrectiva, 'count', async () => 1);
  const res = respuesta();
  await resumen.resumen(peticion(['inspecciones.ver']), res, (e) => {
    throw e;
  });
  const filtro = consulta.include.find((i) => i.as === 'alcanceInspector');
  assert.equal(filtro.where.usuarioId, 'ana');
  assert.equal(filtro.required, true);
  assert.equal(res.body.data.puedeCerrar, false);
  assert.equal(res.body.data.inspecciones[0].responsables[0].nombre, 'Ana');
  assert.equal(res.body.data.inspecciones[0].listaParaCerrar, false);
  const supervisor = respuesta();
  await resumen.resumen(
    peticion(['inspecciones.ver', 'inspecciones.supervisar', 'inspecciones.cerrar']),
    supervisor,
    (e) => {
      throw e;
    },
  );
  assert.equal(
    consulta.include.some((i) => i.as === 'alcanceInspector'),
    false,
  );
  assert.equal(supervisor.body.data.puedeCerrar, true);
});

test('los tres módulos de producción exigen consulta y operación independientes', () => {
  const router = require('../routes/produccion');
  const evaluar = (modulo, ruta, metodo, permisos) => {
    const route = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]).route;
    const prefijos = router.stack
      .filter(
        (l) =>
          !l.route &&
          l.name !== 'router' &&
          l.handle !== require('../middleware/auth') &&
          l.regexp.test(ruta),
      )
      .map((l) => l.handle);
    const middleware = [
      ...prefijos,
      ...route.stack
        .map((l) => l.handle)
        .filter((fn) => fn.toString().includes('permisosRequeridos')),
    ];
    for (const fn of middleware) {
      let continua = false;
      fn({ permisos }, respuesta(), () => {
        continua = true;
      });
      if (!continua) return false;
    }
    return true;
  };
  assert.equal(
    evaluar('produccion.formulas.ver', '/formulas/producto/:productoTerminadoId', 'put', [
      'produccion.formulas.ver',
      'produccion.formulas.editar',
    ]),
    true,
  );
  assert.equal(
    evaluar('produccion.formulas.ver', '/formulas/producto/:productoTerminadoId', 'put', [
      'produccion.formulas.ver',
      'produccion.editar',
    ]),
    false,
  );
  assert.equal(
    evaluar('produccion.ver', '/ordenes', 'post', [
      'produccion.formulas.ver',
      'produccion.formulas.editar',
    ]),
    false,
  );
  assert.equal(
    evaluar('produccion.control.ver', '/control/ordenes/:id/cerrar', 'post', [
      'produccion.control.ver',
      'produccion.cerrar',
    ]),
    true,
  );
  assert.equal(
    evaluar('produccion.control.ver', '/control/ordenes/:id/cerrar', 'post', [
      'produccion.ver',
      'produccion.cerrar',
    ]),
    false,
  );
});
