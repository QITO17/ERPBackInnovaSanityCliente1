'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const { Sequelize } = require('sequelize');
const migration = require('../database/migrations/20261220000001-aprobacion-novedades-recepcion');
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('migración agrega auditoría sin tocar históricos y concede permiso solo a supervisores de Recepción', async (t) => {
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
    CREATE TABLE roles(id uuid PRIMARY KEY, nombre text, estado boolean DEFAULT true);
    CREATE TABLE permissions(id uuid PRIMARY KEY, nombre text UNIQUE, descripcion text, modulo text, estado boolean, "createdAt" timestamptz, "updatedAt" timestamptz);
    CREATE TABLE role_permissions(rol_id uuid REFERENCES roles(id), permiso_id uuid REFERENCES permissions(id), PRIMARY KEY(rol_id,permiso_id));
    CREATE TABLE acciones_mejora_recepcion(id uuid PRIMARY KEY, observacion text, estado text, decision text);
    INSERT INTO roles(id,nombre) VALUES ('${id(1)}','Supervisor'),('${id(2)}','Operativo'),('${id(3)}','Solo calidad');
    INSERT INTO permissions(id,nombre,estado) VALUES ('${id(4)}','Recepcion.Ver',true),('${id(5)}','inspecciones.supervisar',true),('${id(6)}','Recepcion.Editar',true);
    INSERT INTO role_permissions VALUES ('${id(1)}','${id(4)}'),('${id(1)}','${id(5)}'),('${id(2)}','${id(4)}'),('${id(2)}','${id(6)}'),('${id(3)}','${id(5)}');
    INSERT INTO acciones_mejora_recepcion VALUES ('${id(7)}','Observación histórica','GESTIONADA','RECIBIR');`);
  const q = database.getQueryInterface();
  await migration.up(q, Sequelize);
  const historical = (await pg.query('SELECT * FROM acciones_mejora_recepcion')).rows[0];
  assert.equal(historical.observacion, 'Observación histórica');
  assert.equal(historical.justificacion, null);
  assert.equal(historical.gestionado_por, null);
  assert.equal(historical.decision, 'RECIBIR');
  const grants = (
    await pg.query(
      `SELECT rp.rol_id FROM role_permissions rp JOIN permissions p ON p.id=rp.permiso_id WHERE p.nombre='Recepcion.AprobarInconsistencias'`,
    )
  ).rows;
  assert.deepEqual(
    grants.map((r) => r.rol_id),
    [id(1)],
  );
  await pg.exec(
    `INSERT INTO usuarios VALUES ('${id(8)}'); UPDATE acciones_mejora_recepcion SET gestionado_por='${id(8)}',justificacion='Revisado',fecha_gestion=NOW();`,
  );
  await assert.rejects(migration.down(q), /ya existen novedades aprobadas/);
  await assert.rejects(pg.exec(`DELETE FROM usuarios WHERE id='${id(8)}'`), /foreign key/);
});
