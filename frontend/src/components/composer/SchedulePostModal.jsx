/**
 * SchedulePostModal — Browser-based Publish Modal
 * ────────────────────────────────────────────────
 * Two tabs:  "Post Now"  |  "Schedule for Later"
 * Platform toggles for Instagram 📸 and LinkedIn 💼
 * Posts via /api/scheduled/posts which triggers Playwright automation.
 */

import { useState } from "react";

const API_BASE = "/api/scheduled";

export default function SchedulePostModal({ caption, imagePath, onClose, onPublished }) {
  const [tab, setTab] = useState("now");
  const [platforms, setPlatforms] = useState({ instagram: true, linkedin: true });
  const [dateTime, setDateTime] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  const minDateTime = () => {
    const d = new Date(Date.now() + 2 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  };

  const selectedPlatforms = Object.entries(platforms)
    .filter(([, v]) => v)
    .map(([k]) => k);

  // Platform URLs to open immediately on publish
  const PLATFORM_URLS = {
    instagram: "https://www.instagram.com/accounts/login/",
    linkedin: "https://www.linkedin.com/login",
  };

  const handlePublish = async () => {
    if (selectedPlatforms.length === 0) {
      setStatus("error");
      setMessage("Select at least one platform");
      return;
    }
    if (tab === "schedule" && !dateTime) {
      setStatus("error");
      setMessage("Pick a date & time");
      return;
    }

    // ── Immediately open each selected platform in a new tab ──
    selectedPlatforms.forEach(platform => {
      if (PLATFORM_URLS[platform]) {
        window.open(PLATFORM_URLS[platform], "_blank");
      }
    });

    setStatus("loading");
    setMessage("");

    try {
      const body = {
        caption,
        imagePath: imagePath || null,
        platforms: selectedPlatforms,
        scheduledAt: tab === "now" ? new Date().toISOString() : new Date(dateTime).toISOString(),
      };

      const res = await fetch(`${API_BASE}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server error ${res.status}`);
      }

      const data = await res.json();
      setStatus("success");
      setMessage(
        tab === "now"
          ? "✓ Queued — Platforms opened in new tabs. Background automation also running!"
          : `✓ Scheduled for ${new Date(data.scheduledAt).toLocaleString()}`
      );
      if (onPublished) onPublished(data);
    } catch (err) {
      setStatus("error");
      setMessage(err.message || "Something went wrong");
    }
  };

  const PLATS = [
    { id: "instagram", label: "Instagram", icon: "📸", color: "#E1306C" },
    { id: "linkedin", label: "LinkedIn", icon: "💼", color: "#0A66C2" },
  ];

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)",
          backdropFilter: "blur(6px)", zIndex: 9998,
          animation: "fadeSlide 0.2s ease",
        }}
      />

      {/* Modal */}
      <div style={{
        position: "fixed", top: "50%", left: "50%",
        transform: "translate(-50%,-50%)",
        width: "min(460px, 92vw)",
        maxHeight: "90vh",
        display: "flex", flexDirection: "column",
        overflow: "hidden",
        background: "rgba(8,14,35,0.96)",
        border: "1px solid rgba(0,200,255,0.18)",
        borderRadius: 18, 
        zIndex: 9999, color: "#d0e8ff",
        boxShadow: "0 24px 80px rgba(0,0,0,0.6), 0 0 40px rgba(0,220,255,0.08)",
        animation: "fadeSlide 0.35s cubic-bezier(.22,1,.36,1) forwards",
      }}>

        {/* Fixed Header */}
        <div style={{ padding: "28px 26px 0", flexShrink: 0 }}>
          {/* Close button */}
          <button onClick={onClose} style={{
            position: "absolute", top: 18, right: 20,
            background: "none", border: "none",
            color: "rgba(255,255,255,0.3)", fontSize: 18,
            cursor: "pointer", lineHeight: 1, padding: 4,
          }}>✕</button>

          {/* Title */}
          <h3 style={{
            fontSize: 19, fontWeight: 700, marginBottom: 20,
            fontFamily: "'Space Grotesk',sans-serif",
            background: "linear-gradient(135deg,#fff,#00cfff)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            backgroundClip: "text", marginTop: 0
          }}>
            Publish via Browser
          </h3>

          {/* Tabs */}
          <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>
            {[["now", "⚡ Post Now"], ["schedule", "🕐 Schedule"]].map(([t, label]) => (
              <button key={t}
                onClick={() => { setTab(t); setStatus("idle"); setMessage(""); }}
                style={{
                  flex: 1, padding: "10px 14px", borderRadius: 10,
                  border: `1px solid ${tab === t ? "rgba(0,220,255,0.45)" : "rgba(0,220,255,0.08)"}`,
                  background: tab === t ? "rgba(0,220,255,0.12)" : "transparent",
                  color: tab === t ? "#00dcff" : "rgba(255,255,255,0.3)",
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                  transition: "all 0.2s",
                }}>{label}</button>
            ))}
          </div>
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: "0 26px", overflowY: "auto", flex: 1, minHeight: 0 }}>
          {/* Platform toggles */}
          <div style={{ marginBottom: 16 }}>
            <label style={{
              fontSize: 10.5, fontWeight: 600,
              color: "rgba(0,220,255,0.5)",
              display: "block", marginBottom: 8,
              letterSpacing: 1.2, textTransform: "uppercase",
            }}>Platforms</label>
            <div style={{ display: "flex", gap: 8 }}>
              {PLATS.map(p => (
                <button key={p.id}
                  onClick={() => setPlatforms(prev => ({ ...prev, [p.id]: !prev[p.id] }))}
                  style={{
                    flex: 1, display: "flex", alignItems: "center",
                    justifyContent: "center", gap: 8,
                    padding: "10px 14px", borderRadius: 10,
                    border: `1px solid ${platforms[p.id] ? p.color + "60" : "rgba(255,255,255,0.08)"}`,
                    background: platforms[p.id] ? `${p.color}15` : "rgba(255,255,255,0.025)",
                    color: platforms[p.id] ? "#fff" : "rgba(255,255,255,0.28)",
                    fontSize: 13, fontWeight: 500, cursor: "pointer",
                    boxShadow: platforms[p.id] ? `0 0 12px ${p.color}25` : "none",
                    transition: "all 0.2s",
                  }}>{p.icon} {p.label}</button>
              ))}
            </div>
          </div>

          {/* Caption preview */}
          <div style={{ marginBottom: 16 }}>
            <label style={{
              fontSize: 10.5, fontWeight: 600,
              color: "rgba(0,220,255,0.5)",
              display: "block", marginBottom: 8,
              letterSpacing: 1.2, textTransform: "uppercase",
            }}>Caption Preview</label>
            <div style={{
              background: "rgba(0,10,30,0.5)",
              border: "1px solid rgba(0,200,255,0.1)",
              borderRadius: 10, padding: "12px 14px",
              maxHeight: 120, overflowY: "auto",
              fontSize: 12.5, lineHeight: 1.75,
              color: "rgba(200,230,255,0.55)",
              whiteSpace: "pre-wrap",
            }}>
              {caption ? (caption.length > 300 ? caption.slice(0, 300) + "…" : caption) : "No caption"}
            </div>
          </div>

          {/* DateTime picker (schedule tab only) */}
          {tab === "schedule" && (
            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontSize: 10.5, fontWeight: 600,
                color: "rgba(0,220,255,0.5)",
                display: "block", marginBottom: 8,
                letterSpacing: 1.2, textTransform: "uppercase",
              }}>Schedule For</label>
              <input type="datetime-local"
                value={dateTime} onChange={e => setDateTime(e.target.value)}
                min={minDateTime()}
                style={{
                  width: "100%", padding: "11px 14px", borderRadius: 10,
                  background: "rgba(0,10,30,0.5)",
                  border: "1px solid rgba(0,200,255,0.15)",
                  color: "#d0e8ff", fontSize: 13,
                  fontFamily: "'Inter',sans-serif", boxSizing: "border-box"
                }}
              />
            </div>
          )}
        </div>

        {/* Fixed Footer */}
        <div style={{ 
          padding: "16px 26px 24px", 
          flexShrink: 0, 
          borderTop: "1px solid rgba(255,255,255,0.05)",
          background: "rgba(8,14,35,0.96)",
          borderRadius: "0 0 18px 18px"
        }}>
          {/* Status message */}
          {message && (
            <div style={{
              padding: "11px 14px", borderRadius: 10, marginBottom: 14,
              fontSize: 13, fontWeight: 500,
              background: status === "success"
                ? "rgba(0,255,180,0.07)" : "rgba(255,50,80,0.07)",
              border: `1px solid ${status === "success"
                ? "rgba(0,255,180,0.22)" : "rgba(255,50,80,0.22)"}`,
              color: status === "success" ? "#00ffb3" : "#ff8fa3",
              animation: "fadeSlide 0.3s ease",
            }}>
              {message}
            </div>
          )}

          {/* Publish button */}
          <button
            onClick={handlePublish}
            disabled={status === "loading" || status === "success"}
            style={{
              width: "100%", padding: "15px", borderRadius: 11,
              border: "none", cursor: status === "loading" || status === "success" ? "not-allowed" : "pointer",
              fontFamily: "'Space Grotesk',sans-serif",
              fontSize: 14.5, fontWeight: 700, letterSpacing: 0.3,
              background: status === "success"
                ? "rgba(0,255,180,0.12)"
                : status === "loading"
                  ? "rgba(255,255,255,0.06)"
                  : "linear-gradient(135deg, #a855f7 0%, #ec4899 100%)",
              color: status === "success"
                ? "#00ffb3"
                : status === "loading"
                  ? "rgba(255,255,255,0.3)"
                  : "#fff",
              transition: "all 0.22s",
              boxShadow: status === "loading" || status === "success"
                ? "none"
                : "0 8px 28px rgba(168,85,247,0.35)",
            }}>
            {status === "loading" ? (
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
                <span style={{
                  width: 16, height: 16,
                  border: "2px solid rgba(255,255,255,0.2)",
                  borderTopColor: "#fff",
                  borderRadius: "50%",
                  animation: "spin 0.7s linear infinite",
                  display: "inline-block",
                }} />
                Publishing via browser…
              </span>
            ) : status === "success" ? (
              "✓ Done"
            ) : (
              tab === "now" ? "🚀 Publish Now" : "📅 Schedule Post"
            )}
          </button>

          {/* Links to directly open platforms after posting */}
          {status === "success" && selectedPlatforms.length > 0 && (
            <div style={{ display: "flex", gap: 8, marginTop: 16, animation: "fadeSlide 0.3s ease" }}>
              {selectedPlatforms.includes("instagram") && (
                <button
                  onClick={() => window.open("https://www.instagram.com/", "_blank")}
                  style={{
                    flex: 1, padding: "10px", borderRadius: 9,
                    background: "rgba(225,48,108,0.15)", border: "1px solid rgba(225,48,108,0.3)",
                    color: "#ff8fa3", fontSize: 13, fontWeight: 600, cursor: "pointer",
                    transition: "all 0.2s"
                  }}>
                  📸 Open Instagram
                </button>
              )}
              {selectedPlatforms.includes("linkedin") && (
                <button
                  onClick={() => window.open("https://www.linkedin.com/feed/", "_blank")}
                  style={{
                    flex: 1, padding: "10px", borderRadius: 9,
                    background: "rgba(10,102,194,0.15)", border: "1px solid rgba(10,102,194,0.3)",
                    color: "#60a5fa", fontSize: 13, fontWeight: 600, cursor: "pointer",
                    transition: "all 0.2s"
                  }}>
                  💼 Open LinkedIn
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
