/**
 * src/services/validationService.js
 *
 * Brand rule enforcement layer.
 *
 * Rules (all must pass for a caption to be valid):
 *   1. At least 2 brand keywords must appear in the caption (case-insensitive).
 *   2. Every core hashtag must be present verbatim (case-insensitive).
 *   3. No banned word may appear anywhere in the caption (case-insensitive).
 *   4. Caption must not exceed max_caption_length characters.
 *
 * Returns { valid: boolean, errors: string[] }.
 * Callers should attempt one regeneration on failure before marking the post failed.
 */

/**
 * Normalize text: lowercase, strip punctuation, split into word tokens.
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s#_]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
}

/**
 * Validate a generated caption against the organization's brand rules.
 * @param {string} caption - Raw caption returned by OpenAI.
 * @param {object} org     - Organization row from the database.
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validate(caption, org) {
    const errors = [];
    const lowerCaption = caption.toLowerCase();
    const tokens = tokenize(caption);

    // Rule 1: Keyword count
    const matchedKeywords = org.keywords.filter((kw) =>
        lowerCaption.includes(kw.toLowerCase())
    );
    if (matchedKeywords.length < 2) {
        errors.push(
            `Keyword requirement not met. Found ${matchedKeywords.length}/2 required keywords. ` +
            `Matched: [${matchedKeywords.join(', ')}]. Required: [${org.keywords.join(', ')}]`
        );
    }

    // Rule 2: Core hashtags — must be present verbatim
    for (const hashtag of org.core_hashtags) {
        if (!lowerCaption.includes(hashtag.toLowerCase())) {
            errors.push(`Missing required hashtag: ${hashtag}`);
        }
    }

    // Rule 3: Banned words
    for (const banned of org.banned_words) {
        const bannedLower = banned.toLowerCase();
        // Check token-level match (avoids false positive on substrings)
        if (tokens.includes(bannedLower) || lowerCaption.includes(bannedLower)) {
            errors.push(`Caption contains banned word: "${banned}"`);
        }
    }

    // Rule 4: Length
    if (caption.length > org.max_caption_length) {
        errors.push(
            `Caption too long: ${caption.length} chars (max ${org.max_caption_length})`
        );
    }

    return { valid: errors.length === 0, errors };
}

module.exports = { validate };
