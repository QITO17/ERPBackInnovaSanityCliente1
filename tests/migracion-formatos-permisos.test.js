'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const { Sequelize } = require('sequelize');
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('migraciones consolidan asignaciones y separan edición de fórmulas sin modificar inspecciones', async (t) => {
  const pg = new PGlite();
  const database = new Sequelize('postgres://test:test@localhost/test', { logging: false });
  const connection = {
    query(sql, params, callback) {
      if (typeof params === 'function') {
        callback = params;
        params = undefined;
      }
      (params ? pg.query(sql, params) : pg.exec(sql)).then(
        (results) => callback(null, results),
        callback,
      );
    },
  };
  t.mock.method(database.connectionManager, 'getConnection', async () => connection);
  t.mock.method(database.connectionManager, 'releaseConnection', async () => {});
  t.after(async () => {
    await database.close();
    await pg.close();
  });
  await pg.exec(`CREATE TABLE usuarios(id uuid PRIMARY KEY);
    CREATE TABLE formatos_calidad(id uuid PRIMARY KEY);
    CREATE TABLE programaciones_formato(id uuid PRIMARY KEY,formato_calidad_id uuid REFERENCES formatos_calidad(id));
    CREATE TABLE inspectores_programacion(id uuid PRIMARY KEY,programacion_id uuid,usuario_id uuid,asignado_por uuid,fecha_asignacion timestamptz,fecha_retiro timestamptz);
    CREATE TABLE inspectores_inspeccion(id uuid PRIMARY KEY,usuario_id uuid,fecha_retiro timestamptz);
    INSERT INTO usuarios VALUES ('${id(1)}'),('${id(2)}'),('${id(3)}');
    INSERT INTO formatos_calidad VALUES ('${id(4)}');
    INSERT INTO programaciones_formato VALUES ('${id(5)}','${id(4)}'),('${id(6)}','${id(4)}');
    INSERT INTO inspectores_programacion VALUES
      ('${id(7)}','${id(5)}','${id(1)}','${id(3)}','2026-12-17',NULL),
      ('${id(8)}','${id(6)}','${id(1)}','${id(3)}','2026-12-18',NULL),
      ('${id(9)}','${id(6)}','${id(2)}','${id(3)}','2026-12-18',NULL);
    INSERT INTO inspectores_inspeccion VALUES ('${id(10)}','${id(2)}',NULL);
    CREATE TABLE roles(id uuid PRIMARY KEY);
    CREATE TABLE permissions(id uuid PRIMARY KEY,nombre text UNIQUE,descripcion text,modulo text,estado boolean,"createdAt" timestamptz,"updatedAt" timestamptz);
    CREATE TABLE role_permissions(rol_id uuid,permiso_id uuid,PRIMARY KEY(rol_id,permiso_id));
    INSERT INTO roles VALUES ('${id(11)}'),('${id(12)}'),('${id(13)}');
    INSERT INTO permissions(id,nombre,estado) VALUES ('${id(14)}','produccion.formulas.ver',true),('${id(15)}','produccion.editar',true);
    INSERT INTO role_permissions VALUES ('${id(11)}','${id(14)}'),('${id(11)}','${id(15)}'),('${id(12)}','${id(14)}'),('${id(13)}','${id(15)}');`);
  const q = database.getQueryInterface();
  await require('../database/migrations/20261220000002-inspectores-por-formato').up(q, Sequelize);
  await require('../database/migrations/20261220000003-permiso-editar-formulas').up(q, Sequelize);
  const asignados = (
    await pg.query('SELECT usuario_id,asignado_por FROM inspectores_formato ORDER BY usuario_id')
  ).rows;
  assert.deepEqual(
    asignados.map((a) => a.usuario_id),
    [id(1), id(2)],
  );
  assert.ok(asignados.every((a) => a.asignado_por === id(3)));
  assert.equal(
    (await pg.query('SELECT COUNT(*)::int AS n FROM inspectores_programacion')).rows[0].n,
    3,
  );
  assert.equal(
    (await pg.query('SELECT fecha_retiro FROM inspectores_inspeccion')).rows[0].fecha_retiro,
    null,
  );
  const permisos = (
    await pg.query(
      "SELECT rp.rol_id FROM role_permissions rp JOIN permissions p ON p.id=rp.permiso_id WHERE p.nombre='produccion.formulas.editar'",
    )
  ).rows;
  assert.deepEqual(
    permisos.map((p) => p.rol_id),
    [id(11)],
  );
  await assert.rejects(
    pg.exec(
      `INSERT INTO inspectores_formato(formato_calidad_id,usuario_id,asignado_por) VALUES ('${id(4)}','${id(1)}','${id(3)}')`,
    ),
    /unique/,
  );
});
