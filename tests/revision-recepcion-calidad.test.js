'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../models');
const recepcionCtrl = require('../controllers/recepcion/accionMejoraRecepcion.controller');
const inspeccionCtrl = require('../controllers/calidad/inspeccion.controller');
const diario = require('../services/calidad/bloqueo-diario.service');
const permiso = require('../middleware/permiso');

const respuesta = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});
const tx = () => ({ LOCK: { UPDATE: 'UPDATE' }, commit: async () => {}, rollback: async () => {} });

test('editar Recepción no permite aprobar inconsistencias; el permiso específico sí', () => {
  const res = respuesta();
  let continua = false;
  permiso('Recepcion.AprobarInconsistencias')({ permisos: ['Recepcion.Editar'] }, res, () => {
    continua = true;
  });
  assert.equal(continua, false);
  assert.equal(res.statusCode, 403);
  permiso('Recepcion.AprobarInconsistencias')(
    { permisos: ['Recepcion.AprobarInconsistencias'] },
    respuesta(),
    () => {
      continua = true;
    },
  );
  assert.equal(continua, true);
});

test('decisión conserva novedad original y responde después de confirmar la transacción', async (t) => {
  const transaction = tx();
  let confirmada = false;
  const locks = [];
  t.mock.method(models.sequelize, 'transaction', async (callback) => {
    const result = await callback(transaction);
    confirmada = true;
    return result;
  });
  t.mock.method(models.Recepcion, 'findByPk', async (_id, options) => {
    locks.push('recepcion');
    assert.equal(options.lock, 'UPDATE');
    return { estado: 'EN_PROCESO' };
  });
  const original = {
    id: 'accion-1',
    estado: 'PENDIENTE',
    observacion: 'Temperatura fuera de rango',
  };
  const accion = {
    ...original,
    async update(values) {
      Object.assign(this, values);
    },
  };
  t.mock.method(models.AccionMejoraRecepcion, 'findOne', async () => {
    locks.push('accion');
    return accion;
  });
  const res = respuesta();
  const json = res.json;
  res.json = function (body) {
    assert.equal(confirmada, true);
    return json.call(this, body);
  };
  await recepcionCtrl.actualizar(
    {
      params: { id: 'accion-1', recepcionId: 'r1' },
      usuario: { id: 'revisor' },
      body: { decision: 'NO_RECIBIR', observacion: '  Se devuelve al proveedor  ' },
    },
    res,
    (error) => {
      throw error;
    },
  );
  assert.deepEqual(locks, ['recepcion', 'accion']);
  assert.equal(accion.observacion, original.observacion);
  assert.equal(accion.justificacion, 'Se devuelve al proveedor');
  assert.equal(accion.gestionadoPor, 'revisor');
  assert.ok(accion.fechaGestion instanceof Date);
  assert.equal(accion.estado, 'GESTIONADA');
});

test('una decisión gestionada no se sobrescribe y una recepción finalizada no se modifica', async (t) => {
  t.mock.method(models.sequelize, 'transaction', async (callback) => callback(tx()));
  let estado = 'EN_PROCESO';
  t.mock.method(models.Recepcion, 'findByPk', async () => ({ estado }));
  t.mock.method(models.AccionMejoraRecepcion, 'findOne', async () => ({
    estado: 'GESTIONADA',
    update() {
      assert.fail('No debe editarse');
    },
  }));
  const req = { params: {}, usuario: { id: 'u' }, body: {} };
  for (const siguiente of ['EN_PROCESO', 'TERMINADA']) {
    estado = siguiente;
    let error;
    await recepcionCtrl.actualizar(req, respuesta(), (e) => {
      error = e;
    });
    assert.equal(error.status, 409);
  }
});

test('las alertas consultan únicamente novedades pendientes de recepciones en proceso', async (t) => {
  t.mock.method(models.Recepcion, 'findAll', async (options) => {
    assert.equal(options.where.estado, 'EN_PROCESO');
    assert.equal(options.include[0].where.estado, 'PENDIENTE');
    assert.equal(options.include[0].required, true);
    return [{ id: 'r1', accionesMejora: [{ id: 'a1' }] }];
  });
  t.mock.method(models.AccionMejoraRecepcion, 'count', async (options) => {
    assert.equal(options.where.estado, 'PENDIENTE');
    assert.equal(options.include[0].where.estado, 'EN_PROCESO');
    return 1;
  });
  const res = respuesta();
  await recepcionCtrl.pendientes({}, res, (e) => {
    throw e;
  });
  assert.equal(res.body.data.total, 1);
  assert.equal(res.body.data.recepciones.length, 1);
});

test('fecha operativa usa Colombia y una consulta no cierra las acciones pendientes de revisión', async (t) => {
  t.mock.method(models.sequelize, 'query', async (sql) => {
    assert.match(sql, /AT TIME ZONE 'America\/Bogota'/);
    return [{ fecha: '2026-12-20' }];
  });
  const inspeccion = {
    id: 'i1',
    estado: 'PENDIENTE_ACCION',
    fechaInspeccion: '2026-12-15',
    update() {
      assert.fail('La consulta no debe cerrar');
    },
  };
  assert.equal(await diario.fechaActual(), '2026-12-20');
  await diario.cerrarSiVencida(inspeccion);
  await assert.rejects(diario.validarEditable(inspeccion), (e) => e.status === 409);
  assert.equal(inspeccion.estado, 'PENDIENTE_ACCION');
});

async function prepararCierre(
  t,
  { estado = 'PENDIENTE_ACCION', pendiente = false, desviaciones = 0, acciones = 0 } = {},
) {
  const transaction = tx();
  let confirmado = false;
  transaction.commit = async () => {
    confirmado = true;
  };
  t.mock.method(models.sequelize, 'transaction', async () => transaction);
  const inspeccion = {
    id: 'i1',
    versionFormatoId: 'v1',
    estado,
    fechaInspeccion: '2026-12-01',
    fechaInicio: '2026-12-01T14:00:00Z',
    async update(values) {
      Object.assign(this, values);
    },
  };
  t.mock.method(models.Inspeccion, 'findByPk', async () => inspeccion);
  t.mock.method(models.CampoFormato, 'findAll', async () =>
    pendiente ? [{ id: 'campo1', esObligatorio: true }] : [],
  );
  t.mock.method(models.RespuestaInspeccion, 'findAll', async () => []);
  t.mock.method(models.ElementoChecklist, 'findAll', async () => []);
  t.mock.method(models.RespuestaElementoChecklist, 'findAll', async () => []);
  t.mock.method(models.Desviacion, 'count', async () => desviaciones);
  t.mock.method(models.AccionCorrectiva, 'count', async () => acciones);
  let error;
  const res = respuesta();
  await inspeccionCtrl.cerrar({ params: { id: 'i1' }, usuario: { id: 'revisor' } }, res, (e) => {
    error = e;
  });
  return { inspeccion, res, error, confirmado };
}

for (const estado of ['PENDIENTE_ACCION', 'CERRADA_INCOMPLETA']) {
  test(`revisor puede cerrar después de varios días desde ${estado} conservando fecha y hora originales`, async (t) => {
    const { inspeccion, error, confirmado } = await prepararCierre(t, { estado });
    assert.equal(error, undefined);
    assert.equal(confirmado, true);
    assert.equal(inspeccion.estado, 'CERRADA');
    assert.equal(inspeccion.fechaInspeccion, '2026-12-01');
    assert.equal(inspeccion.fechaInicio, '2026-12-01T14:00:00Z');
    assert.equal(inspeccion.cerradaPor, 'revisor');
    assert.ok(inspeccion.fechaCierre instanceof Date);
  });
}
test('cierre posterior no omite respuestas obligatorias', async (t) => {
  const result = await prepararCierre(t, { pendiente: true });
  assert.equal(result.error.status, 409);
  assert.equal(result.confirmado, false);
  assert.equal(result.inspeccion.cerradaPor, undefined);
});
test('cierre posterior no omite desviaciones ni acciones pendientes', async (t) => {
  const result = await prepararCierre(t, { acciones: 1 });
  assert.equal(result.res.statusCode, 409);
  assert.equal(result.inspeccion.estado, 'PENDIENTE_ACCION');
  assert.equal(result.inspeccion.cerradaPor, undefined);
});

test('No cumple crea un reporte comprensible aunque el formulario envíe la observación vacía', async (t) => {
  const controller = require('../controllers/recepcion/verificacionRecepcion.controller');
  t.mock.method(models.sequelize, 'transaction', async (callback) => callback(tx()));
  t.mock.method(models.Recepcion, 'findByPk', async () => ({
    id: 'r1',
    estado: 'EN_PROCESO',
    update: async () => {},
  }));
  t.mock.method(models.VerificacionRecepcion, 'findOne', async () => ({
    id: 'v1',
    plagas: false,
    update: async () => {},
  }));
  t.mock.method(models.AccionMejoraRecepcion, 'findAll', async () => []);
  const creadas = [];
  t.mock.method(models.AccionMejoraRecepcion, 'create', async (values) => {
    creadas.push(values);
  });
  t.mock.method(models.AccionMejoraRecepcion, 'count', async () => 1);
  await controller.actualizar(
    {
      params: { recepcionId: 'r1' },
      body: { plagas: false, novedades: [{ control: 'plagas', observacion: '' }] },
    },
    respuesta(),
    (e) => {
      throw e;
    },
  );
  assert.equal(creadas.length, 1);
  assert.equal(creadas[0].estado, 'PENDIENTE');
  assert.match(creadas[0].observacion, /No cumple.*plagas/);
});

test('cambiar una verificación no elimina una decisión de Calidad ni su novedad original', async (t) => {
  const controller = require('../controllers/recepcion/verificacionRecepcion.controller');
  t.mock.method(models.sequelize, 'transaction', async (callback) => callback(tx()));
  t.mock.method(models.Recepcion, 'findByPk', async () => ({ id: 'r1', estado: 'EN_PROCESO' }));
  t.mock.method(models.VerificacionRecepcion, 'findOne', async () => ({ plagas: false }));
  t.mock.method(models.AccionMejoraRecepcion, 'findAll', async () => [
    {
      control: 'plagas',
      estado: 'GESTIONADA',
      observacion: 'Novedad',
      destroy() {
        assert.fail('No se borra');
      },
    },
  ]);
  let error;
  await controller.actualizar(
    { params: { recepcionId: 'r1' }, body: { plagas: true } },
    respuesta(),
    (e) => {
      error = e;
    },
  );
  assert.equal(error.status, 409);
});

test('no se puede borrar un producto cuya temperatura ya fue revisada por Calidad', async (t) => {
  const controller = require('../controllers/recepcion/detalleRecepcion.controller');
  t.mock.method(models.sequelize, 'transaction', async (callback) => callback(tx()));
  t.mock.method(models.Recepcion, 'findByPk', async () => ({ id: 'r1', estado: 'EN_PROCESO' }));
  t.mock.method(models.AccionMejoraRecepcion, 'count', async () => 1);
  t.mock.method(models.DetalleRecepcion, 'findOne', () => {
    assert.fail('Se rechaza antes de modificar');
  });
  let error;
  await controller.eliminar({ params: { recepcionId: 'r1', id: 'd1' } }, respuesta(), (e) => {
    error = e;
  });
  assert.equal(error.status, 409);
});

test('los fallos de conexión a la DB no se presentan como credenciales inválidas', async (t) => {
  const jwt = require('jsonwebtoken');
  const auth = require('../middleware/auth');
  const controller = require('../controllers/auth.controller');
  t.mock.method(jwt, 'verify', () => ({ id: 'usuario-1' }));
  const temporal = new Error('Fallo temporal de conexión');
  t.mock.method(models.Usuario, 'findByPk', async () => {
    throw temporal;
  });
  for (const [funcion, req] of [
    [auth, { headers: { authorization: 'Bearer prueba' } }],
    [controller.refresh, { body: { refreshToken: 'prueba' } }],
  ]) {
    const res = respuesta();
    let error;
    await funcion(req, res, (e) => {
      error = e;
    });
    assert.equal(error, temporal);
    assert.equal(res.body, undefined);
  }
});

test('editar una recepción conserva un lugar histórico aunque esté inactivo', async (t) => {
  const controller = require('../controllers/recepcion/recepcion.controller');
  let cambios;
  const recepcion = {
    id: 'r1',
    estado: 'EN_PROCESO',
    lugarAreaId: 'lugar-antiguo',
    proveedorId: 'p1',
    bodegaId: null,
    fechaRecepcion: '2026-12-01',
    async update(values) {
      cambios = values;
    },
  };
  t.mock.method(models.Recepcion, 'findByPk', async () => recepcion);
  t.mock.method(models.Proveedor, 'findByPk', async () => ({ estado: true, esProveedor: true }));
  t.mock.method(models.LugarArea, 'findByPk', () => {
    assert.fail('El lugar histórico no se revalida');
  });
  const res = respuesta();
  await controller.actualizar(
    { params: { id: 'r1' }, body: { observaciones: 'Actualizada' } },
    res,
    (e) => {
      throw e;
    },
  );
  assert.equal(cambios.lugarAreaId, 'lugar-antiguo');
  assert.equal(cambios.observaciones, 'Actualizada');
});
