/**
 * src/middleware/requestLogger.js
 * Minimal structured request logger. No external dependencies.
 */

module.exports = function requestLogger(req, res, next) {
    const start = Date.now();
    res.on('finish', () => {
        const ms = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    });
    next();
};
