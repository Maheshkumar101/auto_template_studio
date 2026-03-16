/**
 * src/utils/promptBuilder.js
 *
 * Constructs the OpenAI chat messages array for caption generation.
 *
 * Prompt design philosophy:
 *   - System message: hard brand rules injected as structured constraints.
 *   - User message: image description and the "write a caption" instruction.
 *
 * The model is instructed to return ONLY the caption text with no extra
 * prose, so the raw completion can be used directly by the validation layer.
 */

/**
 * Build the OpenAI messages array for a given brand profile.
 *
 * @param {object} org - Organization row from DB (all brand fields).
 * @param {string} imageUrl - Public URL of the image being captioned.
 * @returns {{ role: string, content: string }[]} Messages array for chat completion.
 */
function buildCaptionMessages(org, imageUrl) {
    const systemPrompt = `
You are a professional Instagram copywriter working exclusively for the brand described below.
Your ONLY task is to write a single Instagram caption and nothing else.
Do NOT include any explanation, preamble, or closing remarks — output the caption text only.

=== BRAND PROFILE ===
Brand Tone: ${org.brand_tone}
Target Audience: ${org.target_audience}
CTA Style: "${org.cta_style}"
Emoji Style: ${org.emoji_style} (minimal = 0–2 emojis | moderate = 3–5 | expressive = 6+)

=== MANDATORY REQUIREMENTS ===
1. Include AT LEAST 2 of these brand keywords naturally in the caption body:
   ${org.keywords.join(', ')}

2. End the caption with ALL of these hashtags (verbatim):
   ${org.core_hashtags.join(' ')}

3. NEVER use any of these banned words (case-insensitive):
   ${org.banned_words.join(', ')}

4. Maximum caption length: ${org.max_caption_length} characters (including hashtags).

=== REQUIRED CAPTION STRUCTURE ===
[Hook]        — One punchy opening line that stops the scroll.
[Body]        — 2–3 sentences expanding on the hook, incorporating brand keywords.
[CTA]         — A single clear call-to-action using the brand's CTA style.
[Hashtags]    — All mandatory core hashtags on a new line. Add up to 5 relevant extra hashtags.

=== OUTPUT FORMAT ===
Return ONLY the caption text. No labels, no quotes, no markdown, no explanations.
`.trim();

    const userPrompt = `
Image URL: ${imageUrl}

Based on the brand profile above and what you can infer about this image, write the Instagram caption now.
`.trim();

    return [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
    ];
}

module.exports = { buildCaptionMessages };
