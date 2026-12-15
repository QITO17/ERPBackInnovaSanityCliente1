const { Permiso } = require('../models');
const { ok, created, fail } = require('../utils/response');
const { limpiarCachePermisos } = require('../middleware/auth');
const { permisosDeRutas } = require('../scripts/auditar-permisos');

const esPermisoDelSistema = (nombre) => permisosDeRutas().includes(nombre);

exports.listar = async (req, res, next) => {
  try {
    const permisos = await Permiso.findAll({
      order: [
        ['modulo', 'ASC'],
        ['nombre', 'ASC'],
      ],
    });

    return ok(res, permisos);
  } catch (err) {
    return next(err);
  }
};

exports.obtener = async (req, res, next) => {
  try {
    const permiso = await Permiso.findByPk(req.params.id);
    if (!permiso) return fail(res, 'Permiso no encontrado', 404);
    return ok(res, permiso);
  } catch (err) {
    return next(err);
  }
};

exports.crear = async (req, res, next) => {
  try {
    const { nombre, descripcion, modulo } = req.body;

    if (!esPermisoDelSistema(nombre)) {
      return fail(res, 'El permiso no corresponde a ninguna ruta del sistema', 400);
    }

    const existente = await Permiso.findOne({ where: { nombre } });
    // SELECT * FROM permissions WHERE nombre = 'nombre';

    if (existente) return fail(res, 'El permiso ya existe', 409);

    const permiso = await Permiso.create({ nombre, descripcion, modulo });

    return created(res, permiso);
  } catch (err) {
    return next(err);
  }
};

exports.actualizar = async (req, res, next) => {
  try {
    const permiso = await Permiso.findByPk(req.params.id);
    if (!permiso) return fail(res, 'Permiso no encontrado', 404);
    if (req.body.nombre && req.body.nombre !== permiso.nombre) {
      return fail(res, 'El nombre técnico de un permiso no se puede modificar', 400);
    }
    await permiso.update(req.body);
    limpiarCachePermisos();
    return ok(res, permiso, 'Permiso actualizado');
  } catch (err) {
    return next(err);
  }
};

exports.eliminar = async (req, res, next) => {
  try {
    const permiso = await Permiso.findByPk(req.params.id);
    if (!permiso) return fail(res, 'Permiso no encontrado', 404);
    if (esPermisoDelSistema(permiso.nombre)) {
      return fail(res, 'Un permiso utilizado por las rutas no se puede eliminar', 409);
    }
    await permiso.destroy();
    limpiarCachePermisos();
    return ok(res, null, 'Permiso eliminado');
  } catch (err) {
    return next(err);
  }
};
