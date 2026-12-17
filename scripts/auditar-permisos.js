'use strict';

const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const { permisosInternos } = require('../config/permission-catalog');

const listarJs = (directorio) =>
  fs.readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(directorio, entrada.name);
    return entrada.isDirectory() ? listarJs(ruta) : entrada.name.endsWith('.js') ? [ruta] : [];
  });

const permisosDeRutas = () => {
  const permisos = new Set();
  for (const archivo of listarJs(path.join(raiz, 'routes'))) {
    const contenido = fs.readFileSync(archivo, 'utf8');
    // Incluye tanto permiso('X.Y') como el middleware requerido en línea:
    // require('middleware/permiso')('X.Y').
    for (const literal of contenido.matchAll(/['"]([A-Za-z_]+(?:\.[A-Za-z_]+)+)['"]/g)) {
      permisos.add(literal[1]);
    }
  }

  // registrarCrud construye estos permisos a partir de prefijos.
  for (const prefijo of ['calidad', 'reglas']) {
    for (const accion of ['ver', 'crear', 'editar', 'eliminar']) permisos.add(`${prefijo}.${accion}`);
  }
  for (const permiso of permisosInternos) permisos.add(permiso);
  return [...permisos].sort();
};

const ejecutar = async () => {
  const rutas = permisosDeRutas();
  console.log(JSON.stringify({ rutas, totalRutas: rutas.length }, null, 2));

  if (process.argv.includes('--db')) {
    require('dotenv').config({ path: path.join(raiz, '.env') });
    const sequelize = require('../database/database');
    try {
      const [filas] = await sequelize.query('SELECT nombre FROM permissions ORDER BY nombre');
      const db = filas.map(({ nombre }) => nombre);
      console.log(
        JSON.stringify(
          {
            faltanEnDb: rutas.filter((nombre) => !db.includes(nombre)),
            sobranEnDb: db.filter((nombre) => !rutas.includes(nombre)),
            totalDb: db.length,
          },
          null,
          2,
        ),
      );
    } finally {
      await sequelize.close();
    }
  }
};

if (require.main === module) ejecutar().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { permisosDeRutas };
