/**
 * prisma/seed.js
 *
 * Creates one sample Organization and one sample InstagramToken so the
 * full pipeline can be tested end-to-end immediately after migrating.
 *
 * Run with: npm run db:seed
 *
 * REPLACE placeholder values (marked with <<<) before running in any
 * environment that talks to a real Instagram account.
 */

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
    // ── Sample Organization ────────────────────────────────────────────────────
    const org = await prisma.organization.upsert({
        where: { id: 'seed-org-0001-0000-0000-000000000001' },
        update: {},
        create: {
            id: 'seed-org-0001-0000-0000-000000000001',
            name: 'Demo Brand',
            brand_tone: 'energetic and inspirational',
            keywords: ['bold', 'limitless', 'authentic', 'power', 'momentum'],
            core_hashtags: ['#DemoBrand', '#BeBold', '#LimitlessLife'],
            banned_words: ['cheap', 'free', 'guarantee', 'as seen on tv'],
            cta_style: 'Shop now →',
            target_audience: 'fitness-oriented millennials aged 25–35',
            emoji_style: 'moderate',
            max_caption_length: 2200,
        },
    });

    console.log(`[seed] Organization created: ${org.id} — ${org.name}`);

    // ── Sample Instagram Token ─────────────────────────────────────────────────
    // NOTE: Replace these values with a real long-lived token from Meta before testing.
    const token = await prisma.instagramToken.upsert({
        where: { org_id: org.id },
        update: {},
        create: {
            org_id: org.id,
            access_token: '<<<REPLACE_WITH_LONG_LIVED_ACCESS_TOKEN>>>',
            ig_user_id: '<<<REPLACE_WITH_IG_USER_ID>>>',
            // Default expiry: 60 days from now
            expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        },
    });

    console.log(`[seed] InstagramToken created for org: ${token.org_id}`);
    console.log(`\n[seed] Done. Use org_id = "${org.id}" when testing POST /api/posts/upload`);
}

main()
    .catch((e) => {
        console.error('[seed] Error:', e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
