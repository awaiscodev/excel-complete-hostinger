// src/config/prisma.js
// Standard Prisma connection (Prisma ka apna engine — db push wala same connection)
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
  log: ["error", "warn"],
  errorFormat: "minimal",
});

module.exports = prisma;