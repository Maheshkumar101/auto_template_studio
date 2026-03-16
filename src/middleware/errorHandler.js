/**
 * src/middleware/errorHandler.js
 * Centralised Express error-handling middleware.
 * Must be registered LAST in app.js so it catches errors from all routes.
 */

// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
    const status = err.status || err.statusCode || 500;
    const message = err.message || 'Internal Server Error';

    // Log full stack in development, minimal in production
    if (process.env.NODE_ENV !== 'production') {
        console.error('[error]', err);
    } else {
        console.error(`[error] ${status} ${message}`);
    }

    res.status(status).json({ error: message });
};
