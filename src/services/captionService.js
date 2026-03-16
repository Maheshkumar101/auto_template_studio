/**
 * src/services/captionService.js
 *
 * Generates a caption for a given image using Google Gemini API.
 * Used by webhookController and postController for post-level caption generation.
 */

const { geminiModel } = require('../config/gemini');
const { buildCaptionMessages } = require('../utils/promptBuilder');

/**
 * Generate a raw caption string via Gemini.
 * @param {object} org  - Full organization row (brand profile).
 * @param {string} imageUrl - Publicly accessible image URL.
 * @returns {Promise<string>} Raw caption text from the model.
 * @throws {Error} If the Gemini API call fails.
 */
async function generateCaption(org, imageUrl) {
    // buildCaptionMessages returns [{role, content}] — join into a single prompt for Gemini
    const messages = buildCaptionMessages(org, imageUrl);
    const prompt = messages.map(m => `${m.role === 'system' ? '[SYSTEM]' : '[USER]'} ${typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}`).join('\n\n');

    const result = await geminiModel.generateContent(prompt);
    const caption = result.response.text()?.trim();

    if (!caption) {
        throw new Error('Gemini returned an empty caption');
    }

    return caption;
}

module.exports = { generateCaption };
