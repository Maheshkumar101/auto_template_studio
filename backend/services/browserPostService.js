/**
 * Browser Post Service — Playwright Automation
 * ──────────────────────────────────────────────
 * Posts to Instagram and LinkedIn using headless Chromium.
 * Uses persistent browser contexts (saved sessions) so
 * the user only needs to log in once.
 *
 * Credentials come from env vars:
 *   IG_USERNAME, IG_PASSWORD
 *   LI_USERNAME, LI_PASSWORD
 */

import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSIONS_DIR = path.join(__dirname, "..", "browser-sessions");

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Human-like typing delay */
const TYPE_OPTS = { delay: 45 };

/** Wait & click helper — waits for selector then clicks */
async function waitClick(page, selector, timeout = 15000) {
  await page.waitForSelector(selector, { timeout });
  await page.click(selector);
}

/** Small random delay to mimic a human */
function humanDelay(min = 800, max = 2200) {
  return new Promise((r) =>
    setTimeout(r, min + Math.random() * (max - min))
  );
}

// ── Instagram ────────────────────────────────────────────────────────────────

export async function postToInstagram({ caption, imagePath, credentials }) {
  const { username, password } = credentials;
  if (!username || !password) throw new Error("Instagram credentials missing");

  const context = await chromium.launchPersistentContext(
    path.join(SESSIONS_DIR, "instagram"),
    {
      headless: true,
      viewport: { width: 1280, height: 900 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      locale: "en-US",
    }
  );

  const page = context.pages()[0] || (await context.newPage());

  try {
    // Navigate to Instagram
    await page.goto("https://www.instagram.com/", { waitUntil: "networkidle", timeout: 30000 });
    await humanDelay(2000, 4000);

    // Check if we need to log in
    const needLogin = await page.$('input[name="username"]');
    if (needLogin) {
      console.log("[IG-Browser] Logging in...");
      await page.fill('input[name="username"]', username, TYPE_OPTS);
      await humanDelay();
      await page.fill('input[name="password"]', password, TYPE_OPTS);
      await humanDelay();
      await page.click('button[type="submit"]');
      await page.waitForNavigation({ waitUntil: "networkidle", timeout: 30000 });
      await humanDelay(3000, 5000);

      // Dismiss "Save Login Info" & "Turn On Notifications" dialogs
      try { await waitClick(page, 'button:has-text("Not Now")', 5000); } catch {}
      await humanDelay();
      try { await waitClick(page, 'button:has-text("Not Now")', 5000); } catch {}
      await humanDelay();
    }

    // Click "New Post" (the + icon in the nav bar)
    console.log("[IG-Browser] Creating new post...");
    await waitClick(page, 'a[href="/create/"]', 8000).catch(async () => {
      // Alternative: SVG new-post button
      await waitClick(page, '[aria-label="New post"]', 8000);
    });
    await humanDelay(1500, 3000);

    // Upload image via the file input
    const fileInput = await page.waitForSelector('input[type="file"]', { timeout: 10000 });
    await fileInput.setInputFiles(imagePath);
    await humanDelay(2000, 4000);

    // Click "Next" twice (crop → filter → caption)
    for (let i = 0; i < 2; i++) {
      try {
        await waitClick(page, 'button:has-text("Next")', 8000);
        await humanDelay(1500, 3000);
      } catch {}
    }

    // Enter caption
    const captionArea = await page.waitForSelector(
      'div[aria-label="Write a caption..."], textarea[aria-label="Write a caption..."]',
      { timeout: 8000 }
    );
    await captionArea.click();
    await page.keyboard.type(caption.slice(0, 2200), TYPE_OPTS); // IG max 2200 chars
    await humanDelay();

    // Click "Share"
    await waitClick(page, 'button:has-text("Share")', 8000);
    await humanDelay(5000, 8000);

    console.log("[IG-Browser] Post shared successfully ✓");
    await context.close();
    return { success: true, platform: "instagram" };
  } catch (err) {
    console.error("[IG-Browser] Error:", err.message);
    await context.close();
    throw err;
  }
}

// ── LinkedIn ─────────────────────────────────────────────────────────────────

export async function postToLinkedIn({ caption, imagePath, credentials }) {
  const { username, password } = credentials;
  if (!username || !password) throw new Error("LinkedIn credentials missing");

  const context = await chromium.launchPersistentContext(
    path.join(SESSIONS_DIR, "linkedin"),
    {
      headless: true,
      viewport: { width: 1280, height: 900 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      locale: "en-US",
    }
  );

  const page = context.pages()[0] || (await context.newPage());

  try {
    await page.goto("https://www.linkedin.com/feed/", { waitUntil: "networkidle", timeout: 30000 });
    await humanDelay(2000, 4000);

    // Check if login is needed
    const needLogin = await page.$('input#username');
    if (needLogin) {
      console.log("[LI-Browser] Logging in...");
      await page.fill("input#username", username, TYPE_OPTS);
      await humanDelay();
      await page.fill("input#password", password, TYPE_OPTS);
      await humanDelay();
      await page.click('button[type="submit"]');
      await page.waitForNavigation({ waitUntil: "networkidle", timeout: 30000 });
      await humanDelay(3000, 5000);
    }

    // Click "Start a post"
    console.log("[LI-Browser] Creating new post...");
    await waitClick(page, 'button:has-text("Start a post")', 8000);
    await humanDelay(1500, 3000);

    // Type caption in the post editor
    const editor = await page.waitForSelector(
      'div[role="textbox"], div.ql-editor',
      { timeout: 8000 }
    );
    await editor.click();
    await page.keyboard.type(caption.slice(0, 3000), TYPE_OPTS);
    await humanDelay();

    // Upload image if path provided
    if (imagePath) {
      // Click the image/media button
      try {
        await waitClick(page, 'button[aria-label="Add a photo"]', 5000);
      } catch {
        await waitClick(page, 'button[aria-label="Add media"]', 5000);
      }
      await humanDelay();
      const fileInput = await page.waitForSelector('input[type="file"]', { timeout: 8000 });
      await fileInput.setInputFiles(imagePath);
      await humanDelay(3000, 5000);
    }

    // Click "Post"
    await waitClick(page, 'button:has-text("Post")', 8000);
    await humanDelay(4000, 6000);

    console.log("[LI-Browser] Post shared successfully ✓");
    await context.close();
    return { success: true, platform: "linkedin" };
  } catch (err) {
    console.error("[LI-Browser] Error:", err.message);
    await context.close();
    throw err;
  }
}

// ── Dispatch (multi-platform) ────────────────────────────────────────────────

export async function dispatchPost({ platforms, caption, imagePath, credentials }) {
  const results = [];

  for (const platform of platforms) {
    try {
      if (platform === "instagram") {
        const r = await postToInstagram({
          caption,
          imagePath,
          credentials: {
            username: credentials.igUsername,
            password: credentials.igPassword,
          },
        });
        results.push(r);
      } else if (platform === "linkedin") {
        const r = await postToLinkedIn({
          caption,
          imagePath,
          credentials: {
            username: credentials.liUsername,
            password: credentials.liPassword,
          },
        });
        results.push(r);
      } else {
        results.push({ success: false, platform, error: `Unsupported platform: ${platform}` });
      }
    } catch (err) {
      results.push({ success: false, platform, error: err.message });
    }
  }

  return results;
}
