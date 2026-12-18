const { Router } = require('express');
const permiso = require('../../middleware/permiso');
const validar = require('../../middleware/validar');

module.exports = ({ controlador, validadores, prefijoPermiso, permisosVer }) => {
  const router = Router();
  const lectura = permisosVer?.length
    ? permisosVer
    : prefijoPermiso === 'calidad'
      ? ['calidad.configuracion.ver', 'calidad.formatos.ver']
      : [`${prefijoPermiso}.ver`];
  router.get('/', permiso(...lectura), controlador.listar);
  router.get(
    '/:id',
    permiso(...lectura),
    validadores.id,
    validar,
    controlador.obtener,
  );
  router.post(
    '/',
    permiso(`${prefijoPermiso}.crear`),
    validadores.crear,
    validar,
    controlador.crear,
  );
  router.put(
    '/:id',
    permiso(`${prefijoPermiso}.editar`),
    validadores.actualizar,
    validar,
    controlador.actualizar,
  );
  router.delete(
    '/:id',
    permiso(`${prefijoPermiso}.eliminar`),
    validadores.id,
    validar,
    controlador.eliminar,
  );
  return router;
};
