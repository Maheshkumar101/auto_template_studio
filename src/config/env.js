/**
 * src/config/env.js
 * Validates required environment variables at startup and exports them.
 * The process exits hard if any required variable is missing, preventing
 * silent misconfiguration in production.
 */

const required = [
  'DATABASE_URL',
  'GEMINI_API_KEY',
  'INSTAGRAM_APP_ID',
  'INSTAGRAM_APP_SECRET',
  'OPENCLAW_WEBHOOK_URL',
  'OPENCLAW_WEBHOOK_SECRET',
  'PUBLIC_BASE_URL',
];

for (const key of required) {
  if (!process.env[key]) {
    console.error(`[env] Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

module.exports = {
  DATABASE_URL: process.env.DATABASE_URL,

  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-1.5-pro',

  INSTAGRAM_APP_ID: process.env.INSTAGRAM_APP_ID,
  INSTAGRAM_APP_SECRET: process.env.INSTAGRAM_APP_SECRET,
  META_GRAPH_API_VERSION: process.env.META_GRAPH_API_VERSION || 'v19.0',
  META_GRAPH_API_BASE: process.env.META_GRAPH_API_BASE || 'https://graph.facebook.com',

  OPENCLAW_WEBHOOK_URL: process.env.OPENCLAW_WEBHOOK_URL,
  OPENCLAW_WEBHOOK_SECRET: process.env.OPENCLAW_WEBHOOK_SECRET,

  PORT: parseInt(process.env.PORT, 10) || 3000,
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL,
  UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
};
