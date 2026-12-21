const { Usuario, Rol, Permiso, Menu, Cargo } = require('../models');
const { ok, fail } = require('../utils/response');
const { generarToken, generarRefreshToken, verificarRefreshToken } = require('../utils/jwt');

const construirRespuestaSesion = (usuario) => {
  const rol = usuario.rol;
  const permisos = (rol?.permisos || []).filter((p) => p.estado).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    modulo: p.modulo,
  }));
  const menus = (rol?.menus || [])
    .filter((m) => m.estado)
    .sort((a, b) => a.orden - b.orden)
    .map((m) => ({
      id: m.id,
      nombre: m.nombre,
      ruta: m.ruta,
      icono: m.icono,
      orden: m.orden,
      estado: m.estado,
    }));

  return {
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      correo: usuario.correo,
      estado: usuario.estado,
      cargoId: usuario.cargoId,
      cargo: usuario.cargo || null,
    },
    rol: rol ? { id: rol.id, nombre: rol.nombre, descripcion: rol.descripcion } : null,
    permisos,
    menus,
  };
};

exports.login = async (req, res, next) => {
  try {
    const { usuario: identificador, password } = req.body;

    const usuario = await Usuario.scope('withPassword').findOne({
      where: { usuario: identificador.trim().toLowerCase() },
      include: [
        { model: Cargo, as: 'cargo' },
        {
          model: Rol,
          as: 'rol',
          include: [
            {
              model: Permiso,
              as: 'permisos',
              through: { attributes: [] },
            },
            {
              model: Menu,
              as: 'menus',
              through: { attributes: [] },
            },
          ],
        },
      ],
    });

    if (!usuario) {
      return fail(res, 'Credenciales inválidas', 401);
    }

    if (!usuario.estado) {
      return fail(res, 'Usuario inactivo', 401);
    }

    if (!usuario.rol || !usuario.rol.estado) {
      return fail(res, 'Rol no válido o inactivo', 403);
    }

    const valido = await usuario.validarPassword(password);

    if (!valido) {
      return fail(res, 'Credenciales inválidas', 401);
    }

    const payload = {
      id: usuario.id,
      usuario: usuario.usuario,
      correo: usuario.correo,
    };

    const token = generarToken(payload);
    const refreshToken = generarRefreshToken(payload);

    const data = {
      token,
      refreshToken,
      ...construirRespuestaSesion(usuario),
    };

    return ok(res, data, 'Sesión iniciada');
  } catch (err) {
    return next(err);
  }
};
exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    const decoded = verificarRefreshToken(refreshToken);
    const usuario = await Usuario.findByPk(decoded.id, {
      include: [{ model: Rol, as: 'rol', attributes: ['id', 'estado'] }],
    });
    if (!usuario || !usuario.estado) return fail(res, 'Usuario no válido', 401);
    if (!usuario.rol || !usuario.rol.estado) return fail(res, 'Rol no válido o inactivo', 403);

    const payload = { id: usuario.id, usuario: usuario.usuario, correo: usuario.correo };
    return ok(res, {
      token: generarToken(payload),
      refreshToken: generarRefreshToken(payload),
    });
  } catch (err) {
    if (['TokenExpiredError', 'JsonWebTokenError', 'NotBeforeError'].includes(err.name))
      return fail(res, 'Refresh token inválido o expirado', 401);
    return next(err);
  }
};

exports.perfil = async (req, res, next) => {
  try {
    const usuario = await Usuario.findByPk(req.usuario.id, {
      include: [
        { model: Cargo, as: 'cargo' },
        {
          model: Rol,
          as: 'rol',
          include: [
            { model: Permiso, as: 'permisos', through: { attributes: [] } },
            { model: Menu, as: 'menus', through: { attributes: [] } },
          ],
        },
      ],
    });
    return ok(res, construirRespuestaSesion(usuario));
  } catch (err) {
    return next(err);
  }
};
