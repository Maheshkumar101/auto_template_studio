/**
 * Scheduled Post Routes
 * ──────────────────────
 * POST   /api/scheduled/posts     — create a scheduled post
 * GET    /api/scheduled/posts     — list all scheduled posts
 * GET    /api/scheduled/posts/:id — get a single post
 * DELETE /api/scheduled/posts/:id — cancel a pending post
 */

import { Router } from "express";
import {
  schedulePost,
  getScheduledPosts,
  getScheduledPost,
  cancelScheduledPost,
} from "../services/schedulerService.js";

const router = Router();

// ── Create scheduled post ────────────────────────────────────────────────────
router.post("/posts", (req, res) => {
  const { caption, imagePath, platforms, scheduledAt } = req.body;

  if (!caption || !caption.trim()) {
    return res.status(400).json({ error: "caption is required" });
  }
  if (!platforms || !Array.isArray(platforms) || platforms.length === 0) {
    return res.status(400).json({ error: "platforms[] is required (e.g. [\"instagram\", \"linkedin\"])" });
  }

  try {
    const post = schedulePost({
      caption: caption.trim(),
      imagePath: imagePath || null,
      platforms,
      scheduledAt: scheduledAt || new Date().toISOString(),
    });
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── List all scheduled posts ─────────────────────────────────────────────────
router.get("/posts", (_req, res) => {
  try {
    res.json(getScheduledPosts());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Get a single scheduled post ──────────────────────────────────────────────
router.get("/posts/:id", (req, res) => {
  const post = getScheduledPost(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.json(post);
});

// ── Cancel a pending post ────────────────────────────────────────────────────
router.delete("/posts/:id", (req, res) => {
  const post = cancelScheduledPost(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.json({ success: true, post });
});

export default router;
