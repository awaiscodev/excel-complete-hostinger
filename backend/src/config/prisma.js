const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");

const adapter = new PrismaMariaDb({
  host: "srv900.hstgr.io",
  port: 3306,
  user: "u848397929_awais",
  password: "Au848397929_awais",
  database: "u848397929_awais",
  connectionLimit: 1,
});

const prisma = new PrismaClient({
  adapter,
});

module.exports = prisma;