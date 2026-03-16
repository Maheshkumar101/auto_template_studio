/**
 * Scheduler Service — Cron-based Post Dispatch
 * ──────────────────────────────────────────────
 * Checks every minute for pending scheduled posts that are due
 * and dispatches them via browserPostService.
 */

import cron from "node-cron";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";
import { dispatchPost } from "./browserPostService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEDULED_FILE = path.join(__dirname, "..", "data", "scheduled_posts.json");

// Ensure data file exists
if (!fs.existsSync(SCHEDULED_FILE)) {
  fs.writeFileSync(SCHEDULED_FILE, "[]");
}

// ── JSON helpers ─────────────────────────────────────────────────────────────

function readPosts() {
  try {
    return JSON.parse(fs.readFileSync(SCHEDULED_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function writePosts(posts) {
  fs.writeFileSync(SCHEDULED_FILE, JSON.stringify(posts, null, 2));
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Create a new scheduled post entry.
 * If scheduledAt is within the next minute, it will be picked up immediately.
 */
export function schedulePost({ caption, imagePath, platforms, scheduledAt }) {
  const posts = readPosts();
  const post = {
    id: uuidv4(),
    caption,
    imagePath: imagePath || null,
    platforms: platforms || [],
    scheduledAt: scheduledAt || new Date().toISOString(),
    status: "pending",    // pending | processing | posted | failed
    results: [],
    errorMessage: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  posts.push(post);
  writePosts(posts);
  console.log(`[Scheduler] Post ${post.id} queued for ${post.scheduledAt}`);
  return post;
}

/** Return all scheduled posts ordered by scheduledAt */
export function getScheduledPosts() {
  return readPosts().sort(
    (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)
  );
}

/** Cancel a pending post */
export function cancelScheduledPost(postId) {
  const posts = readPosts();
  const idx = posts.findIndex((p) => p.id === postId);
  if (idx === -1) return null;

  posts[idx].status = "failed";
  posts[idx].errorMessage = "Cancelled by user";
  posts[idx].updatedAt = new Date().toISOString();
  writePosts(posts);
  console.log(`[Scheduler] Post ${postId} cancelled`);
  return posts[idx];
}

/** Get a single post by ID */
export function getScheduledPost(postId) {
  return readPosts().find((p) => p.id === postId) || null;
}

// ── Cron: check every minute for due posts ───────────────────────────────────

async function processDuePosts() {
  const now = Date.now();
  const WINDOW = 5 * 60 * 1000; // ±5 minutes
  const posts = readPosts();
  let updated = false;

  for (const post of posts) {
    if (post.status !== "pending") continue;
    const due = new Date(post.scheduledAt).getTime();
    if (due > now + WINDOW) continue;   // not due yet
    if (due < now - WINDOW) {
      // Expired — mark as failed
      post.status = "failed";
      post.errorMessage = "Missed schedule window";
      post.updatedAt = new Date().toISOString();
      updated = true;
      continue;
    }

    // Due — process
    console.log(`[Scheduler] Dispatching post ${post.id}...`);
    post.status = "processing";
    post.updatedAt = new Date().toISOString();
    writePosts(posts);

    try {
      const credentials = {
        igUsername: process.env.IG_USERNAME || "",
        igPassword: process.env.IG_PASSWORD || "",
        liUsername: process.env.LI_USERNAME || "",
        liPassword: process.env.LI_PASSWORD || "",
      };

      const results = await dispatchPost({
        platforms: post.platforms,
        caption: post.caption,
        imagePath: post.imagePath,
        credentials,
      });

      post.results = results;
      const allSuccess = results.every((r) => r.success);
      post.status = allSuccess ? "posted" : "failed";
      if (!allSuccess) {
        post.errorMessage = results
          .filter((r) => !r.success)
          .map((r) => `${r.platform}: ${r.error}`)
          .join("; ");
      }
    } catch (err) {
      post.status = "failed";
      post.errorMessage = err.message;
    }

    post.updatedAt = new Date().toISOString();
    updated = true;
  }

  if (updated) writePosts(posts);
}

/** Start the cron scheduler — runs every minute */
export function startScheduler() {
  console.log("[Scheduler] Started — checking every minute for due posts");
  cron.schedule("* * * * *", () => {
    processDuePosts().catch((err) =>
      console.error("[Scheduler] Cron error:", err.message)
    );
  });
}
