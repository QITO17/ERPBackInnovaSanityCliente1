'use strict';

const fs = require('fs');
const path = require('path');
const { permisosDeRutas } = require('./auditar-permisos');

const frontend = path.resolve(__dirname, '../../Front_Bombones_ElPrincipe/src/app');

const listar = (directorio) => fs.readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
  const ruta = path.join(directorio, entrada.name);
  if (entrada.isDirectory()) return listar(ruta);
  return /\.(?:ts|html)$/.test(entrada.name) && !entrada.name.endsWith('.spec.ts') ? [ruta] : [];
});

const permisosFrontend = () => {
  const encontrados = new Set();
  for (const archivo of listar(frontend)) {
    const contenido = fs.readFileSync(archivo, 'utf8');
    for (const patron of [
      /hasPermission\(\s*['"]([A-Za-z_]+(?:\.[A-Za-z_]+)+)['"]/g,
      /permission\s*:\s*['"]([A-Za-z_]+(?:\.[A-Za-z_]+)+)['"]/g,
    ]) {
      for (const coincidencia of contenido.matchAll(patron)) encontrados.add(coincidencia[1]);
    }
    for (const bloque of contenido.matchAll(/hasAnyPermission\(\s*\[([\s\S]*?)\]\s*\)/g)) {
      for (const literal of bloque[1].matchAll(/['"]([A-Za-z_]+(?:\.[A-Za-z_]+)+)['"]/g)) {
        encontrados.add(literal[1]);
      }
    }
  }
  return [...encontrados].sort();
};

const ejecutar = () => {
  const backend = new Set(permisosDeRutas());
  const frontendPermisos = permisosFrontend();
  const faltanEnBackend = frontendPermisos.filter((nombre) => !backend.has(nombre));
  console.log(JSON.stringify({ frontend: frontendPermisos, faltanEnBackend }, null, 2));
  if (faltanEnBackend.length) process.exitCode = 1;
};

if (require.main === module) ejecutar();

module.exports = { permisosFrontend };
