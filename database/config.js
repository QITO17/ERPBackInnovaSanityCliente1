require('dotenv').config();

const common = {
  username: process.env.DB_USER || process.env.PGUSER,
  password: process.env.DB_PASSWORD || process.env.PGPASSWORD,
  database: process.env.DB_NAME || process.env.PGDATABASE,
  host: process.env.DB_HOST || process.env.PGHOST,
  port: process.env.DB_PORT || process.env.PGPORT || 5432,
  dialect: process.env.DB_DIALECT || 'postgres',
  logging: false,
  dialectOptions:
    process.env.PGSSLMODE !== 'disable'
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : undefined,
};

module.exports = {
  development: common,
  test: common,
  production: common,
};
