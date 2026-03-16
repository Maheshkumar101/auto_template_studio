/**
 * src/server.js
 * HTTP server entry point. Starts the Express app on the configured port.
 */

const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/database');

async function main() {
    // Verify DB connectivity before accepting traffic
    await prisma.$connect();
    console.log('[server] Database connected');

    app.listen(env.PORT, () => {
        console.log(`[server] Listening on port ${env.PORT}`);
        console.log(`[server] Health: http://localhost:${env.PORT}/health`);
    });
}

main().catch((err) => {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
});
