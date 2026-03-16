/**
 * src/config/openai.js
 * OpenAI client singleton.
 */

const { default: OpenAI } = require('openai');
const env = require('./env');

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

module.exports = openai;
