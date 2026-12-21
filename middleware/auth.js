// const { verificarToken } = require('../utils/jwt');
// const { fail } = require('../utils/response');
// const { Usuario, Rol, Permiso, Menu } = require('../models');

// module.exports = async (req, res, next) => {
//   try {
//     const header = req.headers.authorization;
//     if (!header || !header.startsWith('Bearer ')) {
//       return fail(res, 'Token no proporcionado', 401);
//     }
//     const token = header.split(' ')[1];
//     const decoded = verificarToken(token);

//     const usuario = await Usuario.findByPk(decoded.id, {
//       include: [
//         {
//           model: Rol,
//           as: 'rol',
//           include: [
//             { model: Permiso, as: 'permisos', through: { attributes: [] } },
//             { model: Menu, as: 'menus', through: { attributes: [] } },
//           ],
//         },
//       ],
//     });

//     if (!usuario || !usuario.estado) {
//       return fail(res, 'Usuario no válido o inactivo', 401);
//     }

//     req.usuario = usuario;
//     req.permisos = (usuario.rol?.permisos || []).map((p) => p.nombre);
//     next();
//   } catch (err) {
//     return fail(res, 'Token inválido o expirado', 401);
//   }
// };
const { verificarToken } = require('../utils/jwt');
const { fail } = require('../utils/response');
const { Usuario, Rol, Permiso } = require('../models');

/*
|--------------------------------------------------------------------------
| RESOLUCIÓN DE PERMISOS POR ROL
|--------------------------------------------------------------------------
| Se consulta en cada petición para que las revocaciones sean inmediatas y
| consistentes en despliegues con varias instancias.
|
*/

/*
|--------------------------------------------------------------------------
| Obtener permisos del rol
|--------------------------------------------------------------------------
*/

const obtenerPermisosRol = async (rolId) => {
  /*
  |--------------------------------------------------------------------------
  | Consulta únicamente permisos
  |--------------------------------------------------------------------------
  */

  const permisos = await Permiso.findAll({
    attributes: ['nombre'],
    include: [
      {
        model: Rol,
        as: 'roles',
        attributes: [],
        through: {
          attributes: [],
        },
        where: {
          id: rolId,
        },
      },
    ],
    where: {
      estado: true,
    },
  });

  return permisos.map((permiso) => permiso.nombre);
};

/*
|--------------------------------------------------------------------------
| AUTH MIDDLEWARE
|--------------------------------------------------------------------------
*/

module.exports = async (req, res, next) => {
  try {
    /*
    |--------------------------------------------------------------------------
    | 1. Obtener Authorization
    |--------------------------------------------------------------------------
    */

    const header = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
      return fail(res, 'Token no proporcionado', 401);
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Extraer token
    |--------------------------------------------------------------------------
    */

    const token = header.split(' ')[1];

    /*
    |--------------------------------------------------------------------------
    | 3. Verificar JWT
    |--------------------------------------------------------------------------
    */

    const decoded = verificarToken(token);

    /*
    |--------------------------------------------------------------------------
    | 4. Buscar usuario
    |--------------------------------------------------------------------------
    |
    | IMPORTANTE:
    |
    | Antes teníamos:
    |
    | Usuario
    |   └── Rol
    |       ├── Permisos
    |       └── Menús
    |
    | Ahora solamente:
    |
    | Usuario
    |   └── Rol
    |
    */

    const usuario = await Usuario.findByPk(decoded.id, {
      attributes: ['id', 'nombre', 'correo', 'usuario', 'cargoId', 'estado', 'rolId'],

      include: [
        {
          model: Rol,
          as: 'rol',

          attributes: ['id', 'nombre', 'descripcion', 'estado'],
        },
      ],
    });

    /*
    |--------------------------------------------------------------------------
    | 5. Validar usuario
    |--------------------------------------------------------------------------
    */

    if (!usuario) {
      return fail(res, 'Usuario no válido', 401);
    }

    if (!usuario.estado) {
      return fail(res, 'Usuario inactivo', 401);
    }

    /*
    |--------------------------------------------------------------------------
    | 6. Validar rol
    |--------------------------------------------------------------------------
    */

    if (!usuario.rol || !usuario.rol.estado) {
      return fail(res, 'Rol no válido o inactivo', 403);
    }

    /*
    |--------------------------------------------------------------------------
    | 7. Obtener permisos
    |--------------------------------------------------------------------------
    */

    const permisos = await obtenerPermisosRol(usuario.rol.id);

    /*
    |--------------------------------------------------------------------------
    | 8. Guardar información en request
    |--------------------------------------------------------------------------
    */

    req.usuario = usuario;

    req.permisos = permisos;

    /*
    |--------------------------------------------------------------------------
    | 9. Continuar
    |--------------------------------------------------------------------------
    */

    next();
  } catch (err) {
    console.error('[AUTH ERROR]', err.message);

    if (['TokenExpiredError', 'JsonWebTokenError', 'NotBeforeError'].includes(err.name))
      return fail(res, 'Token inválido o expirado', 401);
    return next(err);
  }
};

/*
|--------------------------------------------------------------------------
| COMPATIBILIDAD DE INVALIDACIÓN
|--------------------------------------------------------------------------
|
| Los controladores existentes llaman esta función. Se conserva como no-op
| porque ya no existe caché local.
|
*/

module.exports.limpiarCachePermisos = (rolId) => {
  // Compatibilidad con los controladores existentes. Los permisos se resuelven
  // en cada petición, por lo que la revocación es inmediata y consistente
  // incluso cuando existen varias instancias del backend.
  void rolId;
};

module.exports.obtenerPermisosRol = obtenerPermisosRol;
