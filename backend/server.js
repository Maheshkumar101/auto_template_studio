/**
 * SMPS Social Automation — Backend Server
 * ─────────────────────────────────────────
 * Real API integrations for Instagram, LinkedIn, Facebook, YouTube
 *
 * Endpoints:
 *   POST /api/publish/instagram
 *   POST /api/publish/linkedin
 *   POST /api/publish/facebook
 *   POST /api/publish/youtube
 *   POST /api/publish/all          ← publish to all selected platforms at once
 *   GET  /api/health
 */

import express from "express";
import cors from "cors";
import multer from "multer";
import fetch from "node-fetch";
import FormData from "form-data";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import OpenAI from "openai";
import { v4 as uuidv4 } from "uuid";
import scheduledPostRoutes from "./routes/scheduledPostRoutes.js";
import { startScheduler } from "./services/schedulerService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

// ── Data & Uploads directories ─────────────────────────────────────────────
const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const MEDIA_DIR = path.join(UPLOADS_DIR, "media");
const LOGOS_DIR = path.join(UPLOADS_DIR, "logos");

[DATA_DIR, MEDIA_DIR, LOGOS_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

const TEMPLATES_FILE = path.join(DATA_DIR, "templates.json");
const QUEUE_FILE = path.join(DATA_DIR, "queue.json");

if (!fs.existsSync(TEMPLATES_FILE)) fs.writeFileSync(TEMPLATES_FILE, "[]");
if (!fs.existsSync(QUEUE_FILE)) fs.writeFileSync(QUEUE_FILE, "[]");

function readJSON(filePath) {
  try { return JSON.parse(fs.readFileSync(filePath, "utf-8")); }
  catch { return []; }
}
function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// ── SambaNova (via OpenAI SDK) ──────────────────────────────────────────────────────
const SAMBANOVA_MODEL = process.env.SAMBANOVA_MODEL || "DeepSeek-V3.2";
const sambaClient = new OpenAI({
  baseURL: "https://api.sambanova.ai/v1",
  apiKey: process.env.SAMBANOVA_API_KEY || "",
});
console.log(`[SambaNova] Using model: ${SAMBANOVA_MODEL}`);


// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: "*" })); // lock down to your frontend URL in production
app.use(express.json({ limit: "20mb" }));

// Multer: accept base64 from body OR file upload — we'll use base64 from body
const upload = multer({ dest: path.join(__dirname, "tmp") });

// ── Config — load from .env ─────────────────────────────────────────────────
const ENV = {
  // ── Instagram / Facebook (Meta Graph API) ──
  META_APP_ID: process.env.META_APP_ID,
  META_APP_SECRET: process.env.META_APP_SECRET,
  // Long-lived Page access token (also works as User token for IG)
  INSTAGRAM_ACCESS_TOKEN: process.env.INSTAGRAM_ACCESS_TOKEN,
  INSTAGRAM_ACCOUNT_ID: process.env.INSTAGRAM_ACCOUNT_ID,   // IG Business Account ID
  FACEBOOK_ACCESS_TOKEN: process.env.FACEBOOK_ACCESS_TOKEN,
  FACEBOOK_PAGE_ID: process.env.FACEBOOK_PAGE_ID,

  // ── LinkedIn ──
  LINKEDIN_ACCESS_TOKEN: process.env.LINKEDIN_ACCESS_TOKEN,
  LINKEDIN_ORG_ID: process.env.LINKEDIN_ORG_ID,        // e.g. "urn:li:organization:XXXXXXX"

  // ── YouTube (Google OAuth) ──
  YOUTUBE_ACCESS_TOKEN: process.env.YOUTUBE_ACCESS_TOKEN,
  YOUTUBE_CHANNEL_ID: process.env.YOUTUBE_CHANNEL_ID,
  YOUTUBE_CLIENT_ID: process.env.YOUTUBE_CLIENT_ID,
  YOUTUBE_CLIENT_SECRET: process.env.YOUTUBE_CLIENT_SECRET,
  YOUTUBE_REFRESH_TOKEN: process.env.YOUTUBE_REFRESH_TOKEN,

  // ── Anthropic (proxy — optional, keeps your key server-side) ──
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
};

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Convert a base64 data-URI to a Buffer + mime type */
function parseDataURI(dataURI) {
  const [header, data] = dataURI.split(",");
  const mime = header.match(/:(.*?);/)[1];
  return { buffer: Buffer.from(data, "base64"), mime };
}

/** Save buffer to a tmp file and return the path */
function bufferToTmpFile(buffer, ext) {
  const tmpPath = path.join(__dirname, "tmp", `upload_${Date.now()}.${ext}`);
  fs.mkdirSync(path.join(__dirname, "tmp"), { recursive: true });
  fs.writeFileSync(tmpPath, buffer);
  return tmpPath;
}

function cleanup(filePath) {
  try { if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch { }
}

// ── Optional: Proxy Anthropic API ──────────────────────────────────────────
// Keeps your API key off the client entirely
app.post("/api/generate", async (req, res) => {
  if (!ENV.ANTHROPIC_API_KEY) {
    return res.status(400).json({ error: "ANTHROPIC_API_KEY not configured on server" });
  }
  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ENV.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(req.body),
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Instagram Publisher ─────────────────────────────────────────────────────
/**
 * Instagram Container + Publish flow (Meta Graph API v19)
 * Requires: Business/Creator account connected to a Facebook Page
 *
 * Body: { imageDataURI: "data:image/jpeg;base64,...", caption: "...", accessToken?, accountId? }
 */
app.post("/api/publish/instagram", async (req, res) => {
  const {
    imageDataURI,
    caption,
    accessToken = ENV.INSTAGRAM_ACCESS_TOKEN,
    accountId = ENV.INSTAGRAM_ACCOUNT_ID,
  } = req.body;

  if (!accessToken || !accountId) {
    return res.status(400).json({ error: "Instagram access token and account ID are required." });
  }

  let tmpPath = null;
  try {
    // Step 1 — upload image to a publicly reachable URL
    // Instagram Graph API requires a public URL for the image.
    // Option A: upload to your own CDN/S3 (recommended for production)
    // Option B: use a temporary image-hosting service
    // Here we demonstrate using the Meta Graph API image upload via form data
    // by first uploading to Facebook's CDN via the Photo endpoint, then using that URL.

    const { buffer, mime } = parseDataURI(imageDataURI);
    const ext = mime.split("/")[1] || "jpg";
    tmpPath = bufferToTmpFile(buffer, ext);

    // Upload photo to Facebook (not published to timeline) to get a hosted URL
    const fbForm = new FormData();
    fbForm.append("source", fs.createReadStream(tmpPath), { contentType: mime, filename: `post.${ext}` });
    fbForm.append("published", "false");
    fbForm.append("access_token", accessToken);

    const fbUpload = await fetch(
      `https://graph.facebook.com/v19.0/${accountId}/media`,
      { method: "POST", body: fbForm }
    );
    const fbData = await fbUpload.json();
    if (!fbUpload.ok || !fbData.id) {
      throw new Error(`IG Container error: ${JSON.stringify(fbData)}`);
    }

    // Step 2 — create container
    const containerRes = await fetch(
      `https://graph.facebook.com/v19.0/${accountId}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: fbData.id,   // will use uploaded media
          caption,
          access_token: accessToken,
        }),
      }
    );
    const containerData = await containerRes.json();
    if (!containerRes.ok || !containerData.id) {
      throw new Error(`IG Container creation failed: ${JSON.stringify(containerData)}`);
    }

    // Step 3 — wait for container to process
    await new Promise(r => setTimeout(r, 3000));

    // Step 4 — publish container
    const publishRes = await fetch(
      `https://graph.facebook.com/v19.0/${accountId}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creation_id: containerData.id,
          access_token: accessToken,
        }),
      }
    );
    const publishData = await publishRes.json();
    if (!publishRes.ok || !publishData.id) {
      throw new Error(`IG Publish failed: ${JSON.stringify(publishData)}`);
    }

    cleanup(tmpPath);
    res.json({ success: true, postId: publishData.id, platform: "instagram" });

  } catch (err) {
    cleanup(tmpPath);
    console.error("[Instagram]", err.message);
    res.status(500).json({ error: err.message, platform: "instagram" });
  }
});

// ── Instagram (alternative: image URL approach) ────────────────────────────
// Use this helper function in production when you have S3/CDN:
async function publishInstagramWithUrl({ imageUrl, caption, accessToken, accountId }) {
  // Step 1 — create container
  const containerRes = await fetch(
    `https://graph.facebook.com/v19.0/${accountId}/media`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_url: imageUrl, caption, access_token: accessToken }),
    }
  );
  const { id: containerId, error: containerError } = await containerRes.json();
  if (containerError) throw new Error(`Container: ${containerError.message}`);

  // Wait for processing
  await new Promise(r => setTimeout(r, 3000));

  // Step 2 — publish
  const publishRes = await fetch(
    `https://graph.facebook.com/v19.0/${accountId}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: containerId, access_token: accessToken }),
    }
  );
  const { id: postId, error: publishError } = await publishRes.json();
  if (publishError) throw new Error(`Publish: ${publishError.message}`);
  return postId;
}

// ── Facebook Publisher ──────────────────────────────────────────────────────
/**
 * Facebook Page Photo Post (Graph API v19)
 * Body: { imageDataURI: "...", caption: "...", accessToken?, pageId? }
 */
app.post("/api/publish/facebook", async (req, res) => {
  const {
    imageDataURI,
    caption,
    accessToken = ENV.FACEBOOK_ACCESS_TOKEN,
    pageId = ENV.FACEBOOK_PAGE_ID,
  } = req.body;

  if (!accessToken || !pageId) {
    return res.status(400).json({ error: "Facebook access token and page ID are required." });
  }

  let tmpPath = null;
  try {
    const { buffer, mime } = parseDataURI(imageDataURI);
    const ext = mime.split("/")[1] || "jpg";
    tmpPath = bufferToTmpFile(buffer, ext);

    const form = new FormData();
    form.append("source", fs.createReadStream(tmpPath), { contentType: mime, filename: `post.${ext}` });
    form.append("message", caption);
    form.append("access_token", accessToken);

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${pageId}/photos`,
      { method: "POST", body: form }
    );
    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.error?.message || `Facebook upload failed (${response.status})`);
    }

    cleanup(tmpPath);
    res.json({ success: true, postId: data.id, platform: "facebook" });

  } catch (err) {
    cleanup(tmpPath);
    console.error("[Facebook]", err.message);
    res.status(500).json({ error: err.message, platform: "facebook" });
  }
});

// ── LinkedIn Publisher ──────────────────────────────────────────────────────
/**
 * LinkedIn Image Post (REST API v2)
 * 3-step: register upload → upload bytes → create post
 * Body: { imageDataURI: "...", caption: "...", accessToken?, orgId? }
 */
app.post("/api/publish/linkedin", async (req, res) => {
  const {
    imageDataURI,
    caption,
    accessToken = ENV.LINKEDIN_ACCESS_TOKEN,
    orgId = ENV.LINKEDIN_ORG_ID,
  } = req.body;

  if (!accessToken || !orgId) {
    return res.status(400).json({ error: "LinkedIn access token and org ID are required." });
  }

  const author = orgId.startsWith("urn:") ? orgId : `urn:li:organization:${orgId}`;

  try {
    const { buffer, mime } = parseDataURI(imageDataURI);

    // Step 1 — Register upload
    const registerRes = await fetch(
      "https://api.linkedin.com/v2/assets?action=registerUpload",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          registerUploadRequest: {
            recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
            owner: author,
            serviceRelationships: [{
              relationshipType: "OWNER",
              identifier: "urn:li:userGeneratedContent",
            }],
          },
        }),
      }
    );
    const registerData = await registerRes.json();
    if (!registerRes.ok) {
      throw new Error(`LinkedIn register failed: ${JSON.stringify(registerData)}`);
    }

    const uploadUrl = registerData.value.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"].uploadUrl;
    const assetUrn = registerData.value.asset;

    // Step 2 — Upload image bytes
    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": mime,
      },
      body: buffer,
    });
    if (!uploadRes.ok) {
      throw new Error(`LinkedIn image upload failed (${uploadRes.status})`);
    }

    // Step 3 — Create share post
    const postRes = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        author,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text: caption },
            shareMediaCategory: "IMAGE",
            media: [{
              status: "READY",
              description: { text: "SMPS Tech Lab" },
              media: assetUrn,
              title: { text: "SMPS Post" },
            }],
          },
        },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
      }),
    });
    const postData = await postRes.json();
    if (!postRes.ok) {
      throw new Error(`LinkedIn post failed: ${JSON.stringify(postData)}`);
    }

    res.json({ success: true, postId: postData.id, platform: "linkedin" });

  } catch (err) {
    console.error("[LinkedIn]", err.message);
    res.status(500).json({ error: err.message, platform: "linkedin" });
  }
});

// ── YouTube Publisher ───────────────────────────────────────────────────────
/**
 * YouTube Community Post (via Google APIs)
 * Note: Community posts require a channel with 500+ subscribers.
 * For image posts, we use the Community Posts API.
 * Alternative: upload as a Shorts video (wrapped in 60s video).
 *
 * Body: { imageDataURI: "...", caption: "...", accessToken?, channelId? }
 */
app.post("/api/publish/youtube", async (req, res) => {
  const {
    imageDataURI,
    caption,
    accessToken = ENV.YOUTUBE_ACCESS_TOKEN,
    channelId = ENV.YOUTUBE_CHANNEL_ID,
  } = req.body;

  if (!accessToken) {
    return res.status(400).json({ error: "YouTube access token is required." });
  }

  try {
    // Refresh access token if refresh token is available
    let finalAccessToken = accessToken;
    if (ENV.YOUTUBE_REFRESH_TOKEN && ENV.YOUTUBE_CLIENT_ID && ENV.YOUTUBE_CLIENT_SECRET) {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: ENV.YOUTUBE_CLIENT_ID,
          client_secret: ENV.YOUTUBE_CLIENT_SECRET,
          refresh_token: ENV.YOUTUBE_REFRESH_TOKEN,
          grant_type: "refresh_token",
        }),
      });
      const tokenData = await tokenRes.json();
      if (tokenData.access_token) finalAccessToken = tokenData.access_token;
    }

    const { buffer, mime } = parseDataURI(imageDataURI);

    // YouTube Community Post — POST image then create community post
    // Step 1: Upload thumbnail / community post image
    const imageUploadRes = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/watermarks/set?channelId=${channelId}&uploadType=multipart`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${finalAccessToken}`,
          "Content-Type": mime,
        },
        body: buffer,
      }
    );

    // Community Posts API (v3 posts endpoint)
    const communityRes = await fetch(
      "https://www.googleapis.com/youtube/v3/posts?part=id,snippet",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${finalAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          snippet: {
            channelId,
            textOriginal: caption,
            // Image attachment requires a pre-uploaded image asset
            // For full image community posts, use the YouTube Data API
            // Community Posts with images aren't in stable v3 yet —
            // this creates a text-only community post as fallback
          },
        }),
      }
    );
    const communityData = await communityRes.json();

    if (!communityRes.ok) {
      // Fallback: create a text community post if image not supported
      const textPostRes = await fetch(
        "https://www.googleapis.com/youtube/v3/posts?part=id,snippet",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${finalAccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            snippet: { channelId, textOriginal: caption },
          }),
        }
      );
      const textData = await textPostRes.json();
      if (!textPostRes.ok) {
        throw new Error(`YouTube post failed: ${JSON.stringify(textData)}`);
      }
      return res.json({
        success: true,
        postId: textData.id,
        platform: "youtube",
        note: "Published as text community post (image upload not available in YouTube Data API v3 stable)",
      });
    }

    res.json({ success: true, postId: communityData.id, platform: "youtube" });

  } catch (err) {
    console.error("[YouTube]", err.message);
    res.status(500).json({ error: err.message, platform: "youtube" });
  }
});

// ── Publish All ─────────────────────────────────────────────────────────────
/**
 * Publish to all selected platforms in parallel
 * Body: {
 *   platforms: { instagram: true, linkedin: true, facebook: false, youtube: false },
 *   imageDataURI: "data:image/jpeg;base64,...",  // composited SMPS template image
 *   captions: { instagram: "...", linkedin: "...", facebook: "...", youtube: "..." },
 *   // optional per-platform tokens (override .env):
 *   tokens: { instagram: "...", linkedin: "...", facebook: "...", youtube: "..." },
 *   accountIds: { instagram: "...", linkedin: "...", facebook: "...", youtube: "..." }
 * }
 */
app.post("/api/publish/all", async (req, res) => {
  const {
    platforms = {},
    imageDataURI,
    captions = {},
    tokens = {},
    accountIds = {},
  } = req.body;

  if (!imageDataURI) {
    return res.status(400).json({ error: "imageDataURI is required" });
  }

  // Build list of platform tasks
  const tasks = [];
  const PLATFORM_IDS = ["instagram", "linkedin", "facebook", "youtube"];

  for (const pid of PLATFORM_IDS) {
    if (!platforms[pid]) continue;
    tasks.push({ id: pid, caption: captions[pid] || captions.instagram || "" });
  }

  if (tasks.length === 0) {
    return res.status(400).json({ error: "No platforms selected" });
  }

  // Execute all in parallel
  const results = await Promise.allSettled(
    tasks.map(async ({ id, caption }) => {
      const url = `http://localhost:${PORT}/api/publish/${id}`;
      const body = {
        imageDataURI,
        caption,
        ...(tokens[id] && { accessToken: tokens[id] }),
        ...(accountIds[id] && (id === "instagram" ? { accountId: accountIds[id] }
          : id === "linkedin" ? { orgId: accountIds[id] }
            : id === "facebook" ? { pageId: accountIds[id] }
              : { channelId: accountIds[id] })),
      };
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw { platform: id, error: data.error || "Unknown error" };
      return { platform: id, ...data };
    })
  );

  const summary = results.map((r, i) => ({
    platform: tasks[i].id,
    success: r.status === "fulfilled",
    ...(r.status === "fulfilled" ? { postId: r.value.postId } : { error: r.reason?.error || r.reason?.message }),
  }));

  const allSuccess = summary.every(s => s.success);
  res.status(allSuccess ? 200 : 207).json({ results: summary });
});

// ── Caption Generation (SambaNova · DeepSeek-V3.2 via OpenAI SDK) ─────────────────
const SMPS_SYSTEM_PROMPT = `You are the social media manager for SMPS Electric Control Pvt. Ltd. (SMPS Tech Lab), Bangalore.
Write ONLY from the company's POV. NEVER from an intern or student POV.
Tone: professional, warm, humanized. Avoid "training" — use "session / engagement / learning experience".
Brand tags always included: #SMPSTechLab #SMPSElectricControl #SMPSInternship2026

CAPTION LENGTH REQUIREMENTS (strictly enforced):
- Instagram caption: MINIMUM 150 words. Write a rich, engaging narrative with 1-3 relevant emojis woven naturally into the text, not just at the end. Include a compelling opening line, context about the activity, its significance, outcomes, and a closing call-to-action. End with 12-15 hashtags on a new line.
- LinkedIn caption: MINIMUM 170 words. Write a formal, executive-level narrative. No more than 1-2 emojis. Include context, professional value, outcomes, and industry relevance. End with 8-10 hashtags on a new line.

OUTPUT FORMAT — return ONLY valid JSON (no markdown, no code fences, no preamble):
{"instagram":"full caption here (min 150 words + hashtags)","linkedin":"full caption here (min 170 words + hashtags)","hashtags":"top 15 space-separated hashtags","keywords":["k1","k2","k3","k4","k5","k6","k7","k8","k9","k10"]}`;


app.post("/api/caption", async (req, res) => {
  const { description, postType, tone, platforms } = req.body;
  if (!description?.trim()) return res.status(400).json({ error: "description is required" });
  if (!process.env.SAMBANOVA_API_KEY || process.env.SAMBANOVA_API_KEY === "your-sambanova-api-key-here") {
    return res.status(400).json({ error: "SAMBANOVA_API_KEY not configured in backend/.env" });
  }

  const platList = Object.entries(platforms || {}).filter(([, v]) => v).map(([k]) => k).join(", ");
  const userMessage = `Post Type: ${postType || "General"}
Tone: ${tone || "Professional"}
Platforms: ${platList || "instagram"}
Description: ${description.trim()}
Return JSON only. No extra text.`;

  try {
    console.log(`[SambaNova] Calling ${SAMBANOVA_MODEL}...`);
    const response = await sambaClient.chat.completions.create({
      model: SAMBANOVA_MODEL,
      messages: [
        { role: "system", content: SMPS_SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });

    const text = (response.choices[0]?.message?.content || "").trim();
    if (!text) throw new Error("SambaNova returned empty response");

    // Extract JSON block from response
    const jsonMatch = text.match(/{[\s\S]*}/);
    if (!jsonMatch) {
      const hashtags = "#SMPSTechLab #SMPSInternship2026 #ProfessionalGrowth #FutureProfessionals";
      return res.json({ instagram: text, linkedin: text, hashtags, keywords: ["SMPS Tech Lab", "internship", "professional growth", "learning"] });
    }

    let parsed;
    try { parsed = JSON.parse(jsonMatch[0]); }
    catch { return res.status(502).json({ error: "Could not parse JSON from SambaNova", raw: text }); }

    console.log("[SambaNova] Caption generated ✓");
    return res.json(parsed);

  } catch (err) {
    console.error("[SambaNova] Error:", err.message);
    if (err.code === "ETIMEDOUT" || err.message?.includes("timeout")) {
      return res.status(503).json({ error: "SAMBANOVA_TIMEOUT" });
    }
    return res.status(500).json({ error: `SambaNova error: ${err.message}` });
  }
});




// ── Serve uploads as static ────────────────────────────────────────────────
app.use("/uploads", express.static(UPLOADS_DIR));

// ── Multer storage for media & logos (preserve original quality) ────────────
const mediaStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, MEDIA_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  },
});
const logoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, LOGOS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".png";
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  },
});
const uploadMedia = multer({ storage: mediaStorage, limits: { fileSize: 50 * 1024 * 1024 } });
const uploadLogo = multer({ storage: logoStorage, limits: { fileSize: 10 * 1024 * 1024 } });

// ── Template CRUD ──────────────────────────────────────────────────────────
app.get("/api/templates", (req, res) => {
  res.json(readJSON(TEMPLATES_FILE));
});

app.post("/api/templates", (req, res) => {
  const templates = readJSON(TEMPLATES_FILE);
  const newTemplate = {
    id: uuidv4(),
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  templates.push(newTemplate);
  writeJSON(TEMPLATES_FILE, templates);
  res.status(201).json(newTemplate);
});

app.put("/api/templates/:id", (req, res) => {
  const templates = readJSON(TEMPLATES_FILE);
  const idx = templates.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Template not found" });
  templates[idx] = { ...templates[idx], ...req.body, updatedAt: new Date().toISOString() };
  writeJSON(TEMPLATES_FILE, templates);
  res.json(templates[idx]);
});

app.delete("/api/templates/:id", (req, res) => {
  let templates = readJSON(TEMPLATES_FILE);
  const idx = templates.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Template not found" });
  const deleted = templates.splice(idx, 1)[0];
  writeJSON(TEMPLATES_FILE, templates);
  res.json({ success: true, deleted });
});

// ── Upload endpoints (original quality preserved) ──────────────────────────
app.post("/api/upload/media", uploadMedia.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  res.json({ url: `/uploads/media/${req.file.filename}`, originalName: req.file.originalname, size: req.file.size });
});

app.post("/api/upload/logo", uploadLogo.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  res.json({ url: `/uploads/logos/${req.file.filename}`, originalName: req.file.originalname, size: req.file.size });
});

// ── Post Queue ─────────────────────────────────────────────────────────────
app.post("/api/posts/queue", (req, res) => {
  const queue = readJSON(QUEUE_FILE);
  const item = { id: uuidv4(), ...req.body, queuedAt: new Date().toISOString() };
  queue.push(item);
  writeJSON(QUEUE_FILE, queue);
  res.status(201).json(item);
});

app.get("/api/posts/queue", (req, res) => {
  res.json(readJSON(QUEUE_FILE));
});

// ── Scheduled Post Routes ──────────────────────────────────────────────────
app.use("/api/scheduled", scheduledPostRoutes);

// Start background scheduler
startScheduler();

// ── Health check ────────────────────────────────────────────────────────────
app.get("/api/health", (_, res) => {
  res.json({
    status: "ok",
    configured: {
      instagram: !!(ENV.INSTAGRAM_ACCESS_TOKEN && ENV.INSTAGRAM_ACCOUNT_ID),
      facebook: !!(ENV.FACEBOOK_ACCESS_TOKEN && ENV.FACEBOOK_PAGE_ID),
      linkedin: !!(ENV.LINKEDIN_ACCESS_TOKEN && ENV.LINKEDIN_ORG_ID),
      youtube: !!(ENV.YOUTUBE_ACCESS_TOKEN || ENV.YOUTUBE_REFRESH_TOKEN),
      anthropic: !!ENV.ANTHROPIC_API_KEY,
    },
  });
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 SMPS Backend running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
