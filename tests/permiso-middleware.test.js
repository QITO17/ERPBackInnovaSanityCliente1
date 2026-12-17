'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const permiso = require('../middleware/permiso');

const respuesta = () => {
  const estado = { status: null, body: null };
  return {
    estado,
    res: {
      status(status) {
        estado.status = status;
        return this;
      },
      json(body) {
        estado.body = body;
        return this;
      },
    },
  };
};

test('el middleware rechaza una acción no asignada al rol', () => {
  const { res, estado } = respuesta();
  let continuo = false;
  permiso('Recepcion.Editar')(
    { permisos: ['Recepcion.Ver'] },
    res,
    () => { continuo = true; },
  );
  assert.equal(continuo, false);
  assert.equal(estado.status, 403);
});

test('un permiso de Recepción no concede permisos administrativos de Proveedores', () => {
  const { res, estado } = respuesta();
  permiso('Proveedores.Ver')(
    { permisos: ['Recepcion.Ver'] },
    res,
    () => assert.fail('no debe autorizar'),
  );
  assert.equal(estado.status, 403);
});

test('el middleware permite cualquiera de las acciones aceptadas por una dependencia', () => {
  const { res } = respuesta();
  let continuo = false;
  permiso('Recepcion.Ver', 'Recepcion.Crear', 'Recepcion.Editar')(
    { permisos: ['Recepcion.Crear'] },
    res,
    () => { continuo = true; },
  );
  assert.equal(continuo, true);
});

test('una petición sin permisos resueltos devuelve 401', () => {
  const { res, estado } = respuesta();
  permiso('Recepcion.Ver')({}, res, () => assert.fail('no debe autorizar'));
  assert.equal(estado.status, 401);
});

test('los permisos se consultan en cada petición y una revocación es inmediata', async (t) => {
  const { Permiso } = require('../models');
  const auth = require('../middleware/auth');
  let consulta = 0;
  t.mock.method(Permiso, 'findAll', async () => {
    consulta += 1;
    return consulta === 1 ? [{ nombre: 'Recepcion.Ver' }] : [];
  });
  assert.deepEqual(await auth.obtenerPermisosRol('rol-1'), ['Recepcion.Ver']);
  assert.deepEqual(await auth.obtenerPermisosRol('rol-1'), []);
  assert.equal(consulta, 2);
});
