const dotenv = require('dotenv');
dotenv.config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const JWT_SECRET = process.env.JWT_SECRET || (NODE_ENV === 'production' ? null : 'secretkey');

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production');
}

const isProduction = NODE_ENV === 'production';

module.exports = {
  NODE_ENV,
  JWT_SECRET,
  TOKEN_EXPIRY: process.env.TOKEN_EXPIRY || '1h',
  PORT: Number(process.env.PORT) || 3000,
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
  DATABASE: isProduction
    ? {
        dialect: process.env.DB_DIALECT || 'postgres',
        host: process.env.DB_HOST,
        port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
        name: process.env.DB_NAME,
        user: process.env.DB_USER,
        pass: process.env.DB_PASS,
      }
    : {
        dialect: process.env.DB_DIALECT || 'sqlite',
        storage: process.env.DB_STORAGE || (NODE_ENV === 'test' ? ':memory:' : './database.sqlite'),
      },
};
