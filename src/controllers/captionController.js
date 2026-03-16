/**
 * src/controllers/captionController.js
 *
 * POST /api/caption
 * Body: { description, postType, tone, platforms }
 *
 * Uses Google Gemini to generate Instagram + LinkedIn captions,
 * a hashtag block, and SEO keywords — all in one shot.
 * Returns JSON matching the shape the frontend already expects:
 *   { instagram, linkedin, hashtags, keywords }
 */

const { geminiModel } = require('../config/gemini');

const SMPS_SYSTEM_PROMPT = `You are the official social media manager for SMPS Electric Control Pvt. Ltd., Bangalore (also referred to as SMPS Tech Lab). You write captions, hashtags, and keywords exclusively from the company's point of view.

BRAND VOICE & RULES:
- Company: SMPS Electric Control Pvt. Ltd. / SMPS Tech Lab, Bangalore
- Always write from the company POV, never from intern/student POV
- Language: Professional, humanized, not corporate-jargon-heavy
- Never use words like "training" — use "session", "interaction", "engagement", "learning experience"
- Never mention "classroom" in a negative way
- Always end with relevant hashtags
- Keep brand hashtags: #SMPSTechLab #SMPSElectricControl #SMPSInternship2026

SMPS CAPTION STYLE (learned from actual posts):
- Start with an evocative line or day marker (e.g., "✨ Day 3 | Learning with Purpose")
- Body: 2-3 paragraphs, humanized, warm but professional
- Mention specific people/session titles when provided
- End with appreciation/thank-you note if speakers/mentors are mentioned
- Always close captions with: a forward-looking line + hashtags

SMPS HASHTAG FORMULA (10-15 tags):
Brand tags: #SMPSElectricControl #SMPSTechLab #SMPSInternship2026
Content tags: based on topic (e.g., #EntrepreneurialMindset #IndustryInsights)
Reach tags: #ProfessionalGrowth #FutureProfessionals #LearningCulture

INSTAGRAM vs LINKEDIN:
- Instagram: Crisp, slightly warmer, can use 1-2 emojis tastefully, 10-15 hashtags
- LinkedIn: Longer, more executive, formal appreciation, 7-10 hashtags, no excessive emojis

Your output must ALWAYS be a valid JSON object with this exact structure:
{
  "instagram": "full instagram caption with hashtags",
  "linkedin": "full linkedin caption with hashtags",
  "hashtags": "top 15 hashtags space-separated",
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5", "keyword6", "keyword7", "keyword8", "keyword9", "keyword10"]
}

Output ONLY the JSON. No preamble. No explanation. No markdown code blocks.`;

function buildPrompt(description, postType, tone, platforms) {
    const platList = Object.entries(platforms)
        .filter(([, v]) => v)
        .map(([k]) => k)
        .join(', ');
    return `${SMPS_SYSTEM_PROMPT}

Generate captions for this SMPS Tech Lab post.
Post Type: ${postType}
Tone: ${tone}
Platforms: ${platList}
Post Description: ${description}
Remember: Company POV only. High-end professional but humanized. Follow SMPS brand voice exactly.`;
}

async function generateCaption(req, res, next) {
    try {
        const { description, postType, tone, platforms } = req.body;

        if (!description || !description.trim()) {
            return res.status(400).json({ error: 'description is required' });
        }

        const prompt = buildPrompt(
            description.trim(),
            postType || '',
            tone || '',
            platforms || {}
        );

        const result = await geminiModel.generateContent(prompt);
        const text = result.response.text()?.trim();

        if (!text) {
            return res.status(502).json({ error: 'Gemini returned an empty response' });
        }

        let parsed;
        try {
            // Strip any markdown code fences Gemini might include
            const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
            parsed = JSON.parse(clean);
        } catch {
            return res.status(502).json({ error: 'Gemini response could not be parsed as JSON', raw: text });
        }

        return res.json(parsed);
    } catch (err) {
        next(err);
    }
}

module.exports = { generateCaption };
