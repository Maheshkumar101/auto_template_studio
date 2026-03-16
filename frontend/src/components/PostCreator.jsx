import { useState, useRef, useCallback } from "react";
import html2canvas from "html2canvas";
import TemplatePreview, { compositeTemplateWithPhoto, FONT_OPTIONS, CANVAS } from "./TemplatePreview";

const PREVIEW = 540;

export default function PostCreator({ template, onClose, onQueue }) {
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState("image");
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPosition, setMediaPosition] = useState({ x: 50, y: 50 });
  const [headlineText, setHeadlineText] = useState(template?.headline || "");
  const [bodyText, setBodyText] = useState(template?.body || "");
  const [isDragging, setIsDragging] = useState(false);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [exporting, setExporting] = useState(false);
  const [queuing, setQueuing] = useState(false);
  const [uploadedMediaPath, setUploadedMediaPath] = useState("");
  const [exportScale, setExportScale] = useState(2);
  const [fontFamily, setFontFamily] = useState(template?.fontFamily || "Inter");
  const [headlineFontSize, setHeadlineFontSize] = useState(template?.headlineFontSize ?? 80);
  const [bodyFontSize, setBodyFontSize] = useState(template?.bodyFontSize ?? 22);

  // Gradient controls — initialized from template, adjustable per-post
  const initGradientColors = template?.gradientColors
    || (template?.gradientColor ? [template.gradientColor] : ["#0050C8"]);
  const [gradientColors, setGradientColors] = useState(initGradientColors);
  const [gradientOpacity, setGradientOpacity] = useState(template?.gradientOpacity ?? 85);
  const [gradientHeight, setGradientHeight] = useState(template?.gradientHeight ?? 40);
  const [textColor, setTextColor] = useState(template?.textColor || "#FFFFFF");
  const [highlightColor, setHighlightColor] = useState(template?.highlightColor || "");

  function addGradientColor() {
    if (gradientColors.length >= 5) return;
    const defaults = ["#0050C8", "#7B2FBE", "#E53E3E", "#F5A623", "#38B2AC"];
    setGradientColors([...gradientColors, defaults[gradientColors.length] || "#0050C8"]);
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

  const previewRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    setMediaType(file.type.startsWith("video/") ? "video" : "image");
    setMediaFile(file);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/upload/media", { method: "POST", body: fd });
      const data = await res.json();
      setUploadedMediaPath(data.url);
      setMediaUrl(data.url);
    } catch {
      setMediaUrl(URL.createObjectURL(file));
    }
  }, []);

  const onDrop = (e) => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer.files[0]); };

  const onMediaMouseDown = (e) => {
    if (!mediaUrl) return;
    setIsDraggingMedia(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    e.preventDefault();
  };
  const onMediaMouseMove = useCallback((e) => {
    if (!isDraggingMedia) return;
    setMediaPosition(prev => ({
      x: Math.max(0, Math.min(100, prev.x - (e.clientX - dragStart.x) * 0.25)),
      y: Math.max(0, Math.min(100, prev.y - (e.clientY - dragStart.y) * 0.25)),
    }));
    setDragStart({ x: e.clientX, y: e.clientY });
  }, [isDraggingMedia, dragStart]);
  const onMediaMouseUp = () => setIsDraggingMedia(false);

  async function downloadPNG() {
    if (!template?.templateImageUrl || !mediaUrl) return;
    setExporting(true);
    try {
      const result = await compositeTemplateWithPhoto(
        template.templateImageUrl, mediaUrl, {
          scale: exportScale,
          gradientColor: gradientColors[0],
          gradientColors,
          gradientOpacity,
          gradientHeight,
          headlineText,
          bodyText,
          fontFamily,
          headlineFontSize,
          bodyFontSize,
          textColor,
          highlightColor,
        }
      );
      if (result) {
        const a = document.createElement("a");
        const px = CANVAS * exportScale;
        a.download = `${template.name || "post"}-${px}x${px}.png`;
        a.href = result;
        a.click();
      }
    } catch (err) { console.error("Export failed:", err); }
    setExporting(false);
  }

  async function sendToQueue() {
    setQueuing(true);
    try {
      await fetch("/api/posts/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: template?.id, templateImageUrl: template?.templateImageUrl,
          mediaPath: uploadedMediaPath, headlineText, bodyText, mediaPosition,
          fontFamily, headlineFontSize, bodyFontSize,
        }),
      });
      onQueue?.();
    } catch (err) { console.error("Queue failed:", err); }
    setQueuing(false);
  }

  const resLabels = { 1: "1080p (1K)", 2: "2160p (2K)", 4: "4320p (4K)" };

  return (
    <div className="fixed inset-0 z-50 flex bg-black/80 backdrop-blur-sm"
      onMouseMove={onMediaMouseMove} onMouseUp={onMediaMouseUp} onMouseLeave={onMediaMouseUp}
    >
      <div className="flex flex-col lg:flex-row w-full h-full">
        {/* LEFT: Preview */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-auto">
          <div className="relative mb-4">
            <div
              style={{ width: PREVIEW, height: PREVIEW, cursor: mediaUrl ? (isDraggingMedia ? "grabbing" : "grab") : "default" }}
              onMouseDown={onMediaMouseDown}
              className="rounded-xl shadow-2xl border border-gray-700/50 overflow-hidden"
            >
              <TemplatePreview
                templateImageUrl={template?.templateImageUrl || ""}
                mediaUrl={mediaUrl} mediaType={mediaType}
                headlineText={headlineText} bodyText={bodyText}
                footerText={template?.footer}
                size={PREVIEW} mediaPosition={mediaPosition}
                editable={true}
                onHeadlineChange={setHeadlineText} onBodyChange={setBodyText}
                gradientColor={gradientColors[0]}
                gradientColors={gradientColors}
                gradientOpacity={gradientOpacity}
                gradientHeight={gradientHeight}
                headlineFontSize={headlineFontSize}
                bodyFontSize={bodyFontSize} fontFamily={fontFamily}
                textColor={textColor}
                highlightColor={highlightColor}
                previewRef={previewRef}
              />
            </div>
            {mediaUrl && (
              <p className="text-[10px] text-cyan-400/50 text-center mt-2 tracking-wider uppercase font-semibold">
                Drag on preview to reposition media
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
            <div className="flex gap-1.5">
              {[1, 2, 4].map(s => (
                <button key={s} onClick={() => setExportScale(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    exportScale === s ? "bg-cyan-500/20 border border-cyan-500/50 text-cyan-400"
                    : "bg-gray-800/50 border border-gray-700/40 text-gray-500 hover:text-gray-300"
                  }`}>{resLabels[s]}</button>
              ))}
            </div>
            <button onClick={downloadPNG} disabled={exporting || !mediaUrl}
              className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold rounded-xl disabled:opacity-30 transition-all text-sm"
            >{exporting ? "⏳ Compositing..." : `⬇ Download PNG (${resLabels[exportScale]})`}</button>
            <button onClick={sendToQueue} disabled={queuing || !mediaUrl}
              className="px-5 py-2.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-xl disabled:opacity-30 transition-all text-sm"
            >{queuing ? "Queuing..." : "Send to Queue"}</button>
          </div>
        </div>

        {/* RIGHT: Controls */}
        <div className="w-full lg:w-[400px] bg-gray-900/95 border-l border-gray-700/40 p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-bold text-white" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>Post Creator</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl transition-colors">&times;</button>
          </div>

          {/* Upload */}
          <div onDrop={onDrop}
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all mb-5 ${
              isDragging ? "border-cyan-500/60 bg-cyan-500/5" : mediaUrl ? "border-green-500/30 bg-green-500/5" : "border-gray-600/40 hover:border-cyan-500/30 bg-gray-800/30"
            }`}
          >
            {mediaUrl ? (
              <div><p className="text-green-400 text-sm font-semibold mb-1">✓ Media uploaded</p><p className="text-gray-500 text-xs">{mediaFile?.name || "Click to replace"}</p></div>
            ) : (
              <div><p className="text-gray-400 text-2xl mb-2">📸</p><p className="text-gray-300 text-sm font-medium mb-1">Drop photo or video here</p><p className="text-gray-500 text-xs">JPG, PNG, WebP, MP4, MOV</p></div>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept=".jpg,.jpeg,.png,.webp,.mp4,.mov" onChange={e => { handleFile(e.target.files[0]); e.target.value = ""; }} className="hidden" />

          {/* Text */}
          <div className="space-y-3 mb-5">
            <div>
              <label className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider block mb-1">Headline Number</label>
              <input type="text" value={headlineText} onChange={e => setHeadlineText(e.target.value)} placeholder="e.g., 30"
                className="w-full bg-gray-800/60 border border-gray-600/40 rounded-lg px-3 py-2 text-sm text-gray-200 focus:border-cyan-500/50 outline-none transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider block mb-1">Body ([orange]...[/orange], **bold**)</label>
              <textarea value={bodyText} onChange={e => setBodyText(e.target.value)} rows={3}
                className="w-full bg-gray-800/60 border border-gray-600/40 rounded-lg px-3 py-2 text-sm text-gray-200 focus:border-cyan-500/50 outline-none transition-all resize-vertical"
              />
            </div>
          </div>

          {/* Typography */}
          <div className="space-y-3 mb-5 p-3 bg-gray-800/40 rounded-lg border border-gray-700/30">
            <p className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider">Typography</p>
            <div>
              <label className="text-[10px] text-gray-500 uppercase block mb-1">Font</label>
              <select value={fontFamily} onChange={e => setFontFamily(e.target.value)}
                className="w-full bg-gray-800/60 border border-gray-600/40 rounded-lg px-3 py-2 text-sm text-gray-200 outline-none"
              >{FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}</select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-gray-500 uppercase block mb-1">Headline: {headlineFontSize}px</label>
                <input type="range" min="32" max="120" value={headlineFontSize} onChange={e => setHeadlineFontSize(Number(e.target.value))} className="w-full accent-cyan-500" />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 uppercase block mb-1">Body: {bodyFontSize}px</label>
                <input type="range" min="14" max="40" value={bodyFontSize} onChange={e => setBodyFontSize(Number(e.target.value))} className="w-full accent-cyan-500" />
              </div>
            </div>

            {/* Text Color & Highlight */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-gray-500 uppercase block mb-1">Text Color</label>
                <div className="flex items-center gap-2 bg-gray-800/60 rounded-lg px-3 py-1.5 border border-gray-700/20">
                  <input type="color" value={textColor} onChange={e => setTextColor(e.target.value)}
                    className="w-7 h-6 rounded border-none cursor-pointer flex-shrink-0" />
                  <span className="text-xs text-gray-400 font-mono">{textColor}</span>
                </div>
              </div>
              <div>
                <label className="text-[10px] text-gray-500 uppercase block mb-1">Highlight</label>
                <div className="flex items-center gap-2 bg-gray-800/60 rounded-lg px-3 py-1.5 border border-gray-700/20">
                  <input type="color" value={highlightColor || "#000000"} onChange={e => setHighlightColor(e.target.value)}
                    className="w-7 h-6 rounded border-none cursor-pointer flex-shrink-0" />
                  <span className="text-xs text-gray-400 font-mono">{highlightColor || "none"}</span>
                  {highlightColor && (
                    <button onClick={() => setHighlightColor("")}
                      className="w-5 h-5 flex items-center justify-center text-red-400/60 hover:text-red-400 text-xs font-bold"
                    >×</button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Position */}
          {mediaUrl && (
            <div className="p-3 bg-gray-800/40 rounded-lg border border-gray-700/30 mb-5">
              <p className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider mb-2">Media Position</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500">X: {mediaPosition.x.toFixed(0)}%</label>
                  <input type="range" min="0" max="100" value={mediaPosition.x} onChange={e => setMediaPosition(p => ({ ...p, x: Number(e.target.value) }))} className="w-full accent-cyan-500" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Y: {mediaPosition.y.toFixed(0)}%</label>
                  <input type="range" min="0" max="100" value={mediaPosition.y} onChange={e => setMediaPosition(p => ({ ...p, y: Number(e.target.value) }))} className="w-full accent-cyan-500" />
                </div>
              </div>
            </div>
          )}

          {/* ═══ Gradient Controls — shown after photo upload ═══ */}
          {mediaUrl && (
            <div className="p-3 bg-gray-800/40 rounded-lg border border-gray-700/30 mb-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold text-cyan-400/60 uppercase tracking-wider">
                  Gradient Colors ({gradientColors.length})
                </p>
                {gradientColors.length < 5 && (
                  <button
                    onClick={addGradientColor}
                    className="px-2.5 py-1 text-[10px] font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/20 transition-all"
                  >
                    + Add Color
                  </button>
                )}
              </div>

              {/* Color stops */}
              <div className="space-y-2">
                {gradientColors.map((color, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-gray-800/60 rounded-lg px-3 py-1.5 border border-gray-700/20">
                    <span className="text-[10px] text-gray-500 font-mono w-4">{idx + 1}</span>
                    <input
                      type="color" value={color}
                      onChange={e => updateGradientColor(idx, e.target.value)}
                      className="w-7 h-6 rounded border-none cursor-pointer flex-shrink-0"
                    />
                    <span className="text-xs text-gray-400 font-mono flex-1">{color}</span>
                    {gradientColors.length > 1 && (
                      <button
                        onClick={() => removeGradientColor(idx)}
                        className="w-5 h-5 flex items-center justify-center text-red-400/60 hover:text-red-400 hover:bg-red-500/10 rounded transition-all text-xs font-bold"
                      >×</button>
                    )}
                  </div>
                ))}
              </div>

              {/* Preview strip */}
              <div
                className="h-3 rounded-md border border-gray-700/30"
                style={{
                  background: gradientColors.length === 1
                    ? gradientColors[0]
                    : `linear-gradient(to right, ${gradientColors.join(", ")})`,
                }}
              />

              {/* Opacity & Height sliders */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-gray-500 uppercase block mb-1">Opacity: {gradientOpacity}%</label>
                  <input type="range" min="0" max="100" value={gradientOpacity}
                    onChange={e => setGradientOpacity(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
                <div>
                  <label className="text-[10px] text-gray-500 uppercase block mb-1">Height: {gradientHeight}%</label>
                  <input type="range" min="10" max="80" value={gradientHeight}
                    onChange={e => setGradientHeight(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
              </div>
            </div>
          )}

          <div className="p-3 bg-gray-800/30 rounded-lg border border-gray-700/20">
            <p className="text-xs text-gray-500 mb-1">Template</p>
            <p className="text-sm text-gray-300 font-medium">{template?.name || "Untitled"}</p>
            {template?.templateImageUrl && <img src={template.templateImageUrl} alt="" className="mt-2 w-full rounded-lg opacity-60" />}
          </div>
        </div>
      </div>
    </div>
  );
}
