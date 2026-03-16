import { useState, useRef } from "react";
import TemplatePreview, { FONT_OPTIONS } from "./TemplatePreview";

/**
 * TemplateBuilderModal — upload template image + text/font/gradient settings
 * Supports multiple gradient color stops (add/remove), opacity, and height controls.
 */
export default function TemplateBuilderModal({ onClose, onSave, editTemplate = null }) {
  const [name, setName] = useState(editTemplate?.name || "");
  const [templateImageUrl, setTemplateImageUrl] = useState(editTemplate?.templateImageUrl || "");
  const [headline, setHeadline] = useState(editTemplate?.headline || "");
  const [body, setBody] = useState(editTemplate?.body || "");
  const [footer, setFooter] = useState(editTemplate?.footer || "© 2026 SMPS Group. All rights reserved.");

  // Multi-color gradient: backward compat with old single gradientColor
  const initColors = editTemplate?.gradientColors
    || (editTemplate?.gradientColor ? [editTemplate.gradientColor] : ["#0050C8"]);
  const [gradientColors, setGradientColors] = useState(initColors);

  const [gradientOpacity, setGradientOpacity] = useState(editTemplate?.gradientOpacity ?? 85);
  const [gradientHeight, setGradientHeight] = useState(editTemplate?.gradientHeight ?? 40);
  const [headlineFontSize, setHeadlineFontSize] = useState(editTemplate?.headlineFontSize ?? 72);
  const [bodyFontSize, setBodyFontSize] = useState(editTemplate?.bodyFontSize ?? 22);
  const [fontFamily, setFontFamily] = useState(editTemplate?.fontFamily || "Inter");
  const [textColor, setTextColor] = useState(editTemplate?.textColor || "#FFFFFF");
  const [wordHighlightColor, setWordHighlightColor] = useState(editTemplate?.wordHighlightColor || "#F5A623");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fileRef = useRef();

  function addGradientColor() {
    if (gradientColors.length >= 5) return;
    // Pick a complementary default for the new stop
    const defaults = ["#0050C8", "#7B2FBE", "#E53E3E", "#F5A623", "#38B2AC"];
    const next = defaults[gradientColors.length] || "#0050C8";
    setGradientColors([...gradientColors, next]);
  }

  function removeGradientColor(idx) {
    if (gradientColors.length <= 1) return;
    setGradientColors(gradientColors.filter((_, i) => i !== idx));
  }

  function updateGradientColor(idx, color) {
    const updated = [...gradientColors];
    updated[idx] = color;
    setGradientColors(updated);
  }

  async function handleTemplateUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/media", { method: "POST", body: fd });
      const data = await res.json();
      setTemplateImageUrl(data.url);
    } catch (err) {
      console.error("Upload failed:", err);
    }
    setUploading(false);
  }

  async function handleSave() {
    if (!name.trim() || !templateImageUrl) return;
    setSaving(true);
    try {
      await onSave({
        name, templateImageUrl, headline, body, footer,
        gradientColors, gradientOpacity, gradientHeight,
        // Keep single gradientColor for backward compat
        gradientColor: gradientColors[0],
        headlineFontSize, bodyFontSize, fontFamily,
        textColor, wordHighlightColor,
      }, editTemplate?.id);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700/60 rounded-2xl shadow-2xl max-w-[1100px] w-full max-h-[92vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700/40">
          <h2 className="text-xl font-bold text-white" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
            {editTemplate ? "Edit Template" : "Create New Template"}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl transition-colors">✕</button>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 p-6">
          {/* ═══ Left: Controls ═══ */}
          <div className="flex-1 space-y-4 min-w-0">
            {/* Template Name */}
            <div>
              <label className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider block mb-1.5">Name *</label>
              <input
                type="text" value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g., SMPS Internship Template"
                className="w-full bg-gray-800/60 border border-gray-600/40 rounded-lg px-3.5 py-2.5 text-sm text-gray-200 focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 outline-none transition-all"
              />
            </div>

            {/* Template Image Upload */}
            <div>
              <label className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider block mb-1.5">Template Image *</label>
              <div
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                  templateImageUrl ? "border-green-500/30 bg-green-500/5" : "border-gray-600/40 hover:border-cyan-500/30 bg-gray-800/30"
                }`}
              >
                {uploading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
                    <span className="text-cyan-400 text-sm">Uploading...</span>
                  </div>
                ) : templateImageUrl ? (
                  <div>
                    <p className="text-green-400 text-sm font-semibold mb-1">✓ Template uploaded</p>
                    <p className="text-gray-500 text-xs">Click to replace</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-gray-400 text-2xl mb-2">📐</p>
                    <p className="text-gray-300 text-sm font-medium">Upload template image (1080×1080)</p>
                  </div>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleTemplateUpload} className="hidden" />
            </div>

            {/* Font selection */}
            <div>
              <label className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider block mb-1.5">Font Family</label>
              <select
                value={fontFamily} onChange={e => setFontFamily(e.target.value)}
                className="w-full bg-gray-800/60 border border-gray-600/40 rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:border-cyan-500/50 outline-none transition-all"
              >
                {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>

            {/* Text defaults */}
            <div className="border border-gray-700/30 rounded-xl p-4 space-y-3">
              <p className="text-[10px] font-semibold text-cyan-400/40 uppercase tracking-wider">Default Text (editable per-post)</p>

              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Headline</label>
                <input
                  type="text" value={headline} onChange={e => setHeadline(e.target.value)}
                  placeholder='e.g., 30'
                  className="w-full bg-gray-800/40 border border-gray-700/30 rounded-lg px-3 py-2 text-sm text-gray-300 focus:border-cyan-500/50 outline-none transition-all"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                  Body
                </label>
                <p className="text-[9px] text-gray-600 mb-1.5 leading-relaxed">
                  Colors: <code className="text-orange-400">[orange]</code> <code className="text-red-400">[red]</code> <code className="text-blue-400">[blue]</code> <code className="text-green-400">[green]</code> <code className="text-yellow-400">[yellow]</code> <code className="text-pink-400">[pink]</code> <code className="text-purple-400">[purple]</code> <code className="text-cyan-400">[cyan]</code> <code className="text-white">[white]</code> or <code className="text-gray-400">[#HEX]</code>
                  &nbsp;·&nbsp; <code>**bold**</code> &nbsp;·&nbsp; <code>_italic_</code>
                </p>
                <textarea
                  value={body} onChange={e => setBody(e.target.value)} rows={2}
                  placeholder='e.g., days into the R&D internship at [orange]SMPS Tech Lab[/orange].'
                  className="w-full bg-gray-800/40 border border-gray-700/30 rounded-lg px-3 py-2 text-sm text-gray-300 focus:border-cyan-500/50 outline-none transition-all resize-vertical"
/>
              </div>

              {/* Font sizes */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Headline Size: {headlineFontSize}px</label>
                  <input type="range" min="32" max="120" value={headlineFontSize} onChange={e => setHeadlineFontSize(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Body Size: {bodyFontSize}px</label>
                  <input type="range" min="14" max="40" value={bodyFontSize} onChange={e => setBodyFontSize(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
              </div>

              {/* ═══ Text Color & Word Highlight ═══ */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Text Color</label>
                  <div className="flex items-center gap-2 bg-gray-800/40 rounded-lg px-3 py-2 border border-gray-700/20">
                    <input
                      type="color"
                      value={textColor}
                      onChange={e => setTextColor(e.target.value)}
                      className="w-8 h-7 rounded border-none cursor-pointer flex-shrink-0"
                    />
                    <span className="text-xs text-gray-400 font-mono flex-1">{textColor}</span>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                    Word Highlight <span className="text-gray-600">([orange])</span>
                  </label>
                  <div className="flex items-center gap-2 bg-gray-800/40 rounded-lg px-3 py-2 border border-gray-700/20">
                    <input
                      type="color"
                      value={wordHighlightColor}
                      onChange={e => setWordHighlightColor(e.target.value)}
                      className="w-8 h-7 rounded border-none cursor-pointer flex-shrink-0"
                    />
                    <span className="text-xs text-gray-400 font-mono flex-1">{wordHighlightColor}</span>
                  </div>
                </div>
              </div>

              {/* ═══ Multi-Color Gradient Controls ═══ */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                    Gradient Colors ({gradientColors.length})
                  </label>
                  {gradientColors.length < 5 && (
                    <button
                      onClick={addGradientColor}
                      className="px-2.5 py-1 text-[10px] font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/20 transition-all"
                    >
                      + Add Color
                    </button>
                  )}
                </div>

                {/* Color stops list */}
                <div className="space-y-2">
                  {gradientColors.map((color, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-gray-800/40 rounded-lg px-3 py-2 border border-gray-700/20">
                      <span className="text-[10px] text-gray-500 font-mono w-4">{idx + 1}</span>
                      <input
                        type="color"
                        value={color}
                        onChange={e => updateGradientColor(idx, e.target.value)}
                        className="w-8 h-7 rounded border-none cursor-pointer flex-shrink-0"
                      />
                      <span className="text-xs text-gray-400 font-mono flex-1">{color}</span>
                      {gradientColors.length > 1 && (
                        <button
                          onClick={() => removeGradientColor(idx)}
                          className="w-6 h-6 flex items-center justify-center text-red-400/60 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-all text-sm font-bold"
                          title="Remove color"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Gradient preview strip */}
                <div
                  className="h-4 rounded-lg border border-gray-700/30"
                  style={{
                    background: gradientColors.length === 1
                      ? gradientColors[0]
                      : `linear-gradient(to right, ${gradientColors.join(", ")})`,
                  }}
                />

                {/* Opacity & Height */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Opacity: {gradientOpacity}%</label>
                    <input type="range" min="0" max="100" value={gradientOpacity} onChange={e => setGradientOpacity(Number(e.target.value))} className="w-full accent-cyan-500" />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Height: {gradientHeight}%</label>
                    <input type="range" min="10" max="80" value={gradientHeight} onChange={e => setGradientHeight(Number(e.target.value))} className="w-full accent-cyan-500" />
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleSave}
              disabled={!name.trim() || !templateImageUrl || saving}
              className="w-full py-3 rounded-xl font-bold text-white bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-purple-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all text-sm"
            >
              {saving ? "Saving..." : editTemplate ? "Update Template" : "Save Template"}
            </button>
          </div>

          {/* ═══ Right: Live Preview ═══ */}
          <div className="flex-shrink-0">
            <label className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider block mb-2">Preview</label>
            <div className="border border-gray-700/40 rounded-xl overflow-hidden bg-gray-800" style={{ width: 360, height: 360 }}>
              <TemplatePreview
                templateImageUrl={templateImageUrl}
                size={360}
                headlineText={headline}
                bodyText={body}
                footerText={footer}
                gradientColors={gradientColors}
                gradientColor={gradientColors[0]}
                gradientOpacity={gradientOpacity}
                gradientHeight={gradientHeight}
                headlineFontSize={headlineFontSize}
                bodyFontSize={bodyFontSize}
                fontFamily={fontFamily}
                textColor={textColor}
                wordHighlightColor={wordHighlightColor}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
