require('dotenv').config();
const { Sequelize } = require('sequelize');

// const sequelize = new Sequelize(
//   process.env.DB_NAME,
//   process.env.DB_USER,
//   process.env.DB_PASSWORD,

//   {
//     host: process.env.DB_HOST,
//     port: process.env.DB_PORT,
//     dialect: process.env.DB_DIALECT || 'postgres',
//     logging: false,
//     pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
//   },

// );

const database = process.env.DB_NAME || process.env.PGDATABASE;
const username = process.env.DB_USER || process.env.PGUSER;
const password = process.env.DB_PASSWORD || process.env.PGPASSWORD;
const host = process.env.DB_HOST || process.env.PGHOST;
const port = process.env.DB_PORT || process.env.PGPORT || 5432;

const sequelize = new Sequelize(database, username, password, {
  host,
  port,
  dialect: 'postgres',

  logging: false,

  pool: {
    max: 10,
    min: 2,
    acquire: 30000,
    idle: 10000,
  },

  dialectOptions:
    process.env.PGSSLMODE === 'disable'
      ? undefined
      : { ssl: { require: true, rejectUnauthorized: false } },
});
module.exports = sequelize;
