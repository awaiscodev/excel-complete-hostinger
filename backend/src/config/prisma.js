const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");

const dbUrl = new URL(process.env.DATABASE_URL);

const adapter = new PrismaMariaDb({
  host: dbUrl.hostname,
  port: dbUrl.port ? Number(dbUrl.port) : 3306,
  user: decodeURIComponent(dbUrl.username),
  password: decodeURIComponent(dbUrl.password),
  database: dbUrl.pathname.replace(/^\//, ""),

  // Local development + remote Hostinger DB ke liye safer settings
  connectionLimit: 5,
  acquireTimeout: 60000,
  connectTimeout: 60000,
  socketTimeout: 60000,
  idleTimeout: 10000,
});

const prisma = new PrismaClient({
  adapter,
  log: ["error"],
  errorFormat: "minimal",
});

module.exports = prisma;