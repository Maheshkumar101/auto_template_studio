/**
 * src/config/database.js
 * Singleton Prisma client. Import this everywhere instead of newing up
 * multiple PrismaClient instances (which would exhaust the connection pool).
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['error'],
});

module.exports = prisma;
