const test = require('node:test');
const assert = require('node:assert/strict');
const Producto = require('../models/Recepcion/Producto');

const productoBase = {
  codigo: 'PRUEBA-TIPO',
  nombre: 'Producto de prueba',
  categoriaProductoId: '11111111-1111-4111-8111-111111111111',
  unidadMedidaId: '22222222-2222-4222-8222-222222222222',
  estado: true,
};

test('acepta los cinco tipos de producto, incluidos los semielaborados', async () => {
  for (const tipoProducto of ['MP', 'INSUMO', 'EMPAQUE', 'PT', 'SE']) {
    await Producto.build({ ...productoBase, tipoProducto }).validate();
  }
});

test('rechaza un tipo de producto no permitido', async () => {
  await assert.rejects(
    Producto.build({ ...productoBase, tipoProducto: 'OTRO' }).validate(),
    /Validation isIn on tipoProducto failed/,
  );
});

test('exige tipo de producto', async () => {
  await assert.rejects(
    Producto.build(productoBase).validate(),
    /Producto.tipoProducto cannot be null/,
  );
});

test('elimina un producto sin uso y explica cómo retirar uno con documentos asociados', async (t) => {
  const ctrl = require('../controllers/recepcion/productos.controller');
  const destroy = t.mock.fn(async () => {});
  t.mock.method(Producto, 'findByPk', async () => ({ destroy }));
  let status, respuesta;
  const res = { status(s) { status = s; return this; }, json(body) { respuesta = body; return this; } };
  const next = e => { throw e; };
  await ctrl.eliminar({ params: { id: 'producto' } }, res, next);
  assert.equal(destroy.mock.callCount(), 1);
  assert.equal(respuesta.message, 'Producto eliminado');
  t.mock.method(Producto, 'findByPk', async () => ({ destroy: async () => {
    throw Object.assign(new Error('FK'), { name: 'SequelizeForeignKeyConstraintError' });
  } }));
  await ctrl.eliminar({ params: { id: 'usado' } }, res, next);
  assert.equal(status, 409);
  assert.match(respuesta.message, /Inactivo/);
});

test('el catálogo unificado de terceros respeta los permisos existentes de proveedores por acción', () => {
  const router = require('../routes/recepcion/tercero.routes');
  for (const [path, method, permiso] of [
    ['/', 'get', 'Ver'], ['/:id', 'get', 'Ver'],
    ['/', 'post', 'Crear'], ['/:id', 'put', 'Editar'], ['/:id', 'delete', 'Eliminar'],
  ]) {
    const ruta = router.stack.find(l => l.route?.path === path && l.route.methods[method]).route;
    const validar = permisos => {
      let status, permitido = false;
      ruta.stack[0].handle({ permisos }, { status(s) { status = s; return this; }, json() {} }, () => { permitido = true; });
      return { status, permitido };
    };
    assert.equal(validar([`Proveedores.${permiso}`]).permitido, true);
    assert.equal(validar([`Terceros.${permiso}`]).permitido, true);
    assert.equal(validar(['produccion.control.ver']).status, 403);
  }
});
