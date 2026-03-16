const { GoogleGenerativeAI } = require('@google/generative-ai');
const env = require('./env');

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

const geminiModel = genAI.getGenerativeModel({
    model: env.GEMINI_MODEL || 'gemini-1.5-pro',
});

module.exports = { genAI, geminiModel };
