/**
 * TemplatePreview — pixel-perfect 1080×1080 template renderer
 *
 * Uses pixel-level white replacement for compositing.
 * Photo fills the media zone between header and footer.
 * Text is LEFT-aligned with large inline headline number (like "30" in reference).
 *
 * ZONE LAYOUT:
 *   Header:  top 190px  — logos band
 *   Media:   content zone (photo + gradient + text) — 820px (190 to 1010)
 *   Footer:  bottom 70px (1010 to 1080)  — copyright text
 *   Photo L/R margin: 30px each side (width=1020)
 */

const CANVAS = 1080;

const FONT_OPTIONS = [
  { value: "Inter", label: "Inter" },
  { value: "Georgia", label: "Georgia (Serif)" },
  { value: "Roboto", label: "Roboto" },
  { value: "Playfair Display", label: "Playfair Display" },
  { value: "Oswald", label: "Oswald" },
  { value: "Montserrat", label: "Montserrat" },
  { value: "Poppins", label: "Poppins" },
  { value: "Lora", label: "Lora (Serif)" },
  { value: "Raleway", label: "Raleway" },
  { value: "Source Sans 3", label: "Source Sans" },
];

export { FONT_OPTIONS, CANVAS };

// Parse hex color to {r,g,b}
function hexToRgb(hex) {
  const h = hex.replace(/^#/, "");
  return {
    r: parseInt(h.substring(0, 2), 16) || 0,
    g: parseInt(h.substring(2, 4), 16) || 0,
    b: parseInt(h.substring(4, 6), 16) || 0,
  };
}

// Build a CSS linear-gradient string from an array of colors + opacity
function buildMultiColorGradient(colors, opacity) {
  if (!colors || colors.length === 0) colors = ["#0050C8"];
  const alpha = opacity / 100;
  const halfAlpha = alpha / 2;

  if (colors.length === 1) {
    const gc = hexToRgb(colors[0]);
    return `linear-gradient(to top, rgba(${gc.r},${gc.g},${gc.b},${alpha}) 0%, rgba(${gc.r},${gc.g},${gc.b},${halfAlpha}) 40%, transparent 70%)`;
  }

  // Multi-color: build gradient stops from bottom to top
  const stops = [];
  const count = colors.length;
  for (let i = 0; i < count; i++) {
    const gc = hexToRgb(colors[i]);
    const pct = Math.round((i / (count - 1)) * 60); // spread colors across bottom 60%
    const a = alpha * (1 - (pct / 100)); // fade towards top
    stops.push(`rgba(${gc.r},${gc.g},${gc.b},${Math.max(0, a).toFixed(3)}) ${pct}%`);
  }
  stops.push(`transparent 75%`);
  return `linear-gradient(to top, ${stops.join(", ")})`;
}

export default function TemplatePreview({
  templateImageUrl = "",
  mediaUrl = "",
  mediaType = "image",
  size = 540,
  mediaPosition = { x: 50, y: 50 },
  previewRef,
  exportMode = false,
  headlineText = "",
  bodyText = "",
  footerText = "© 2026 SMPS Group. All rights reserved.",
  gradientColor = "#0050C8",
  gradientColors,
  gradientOpacity = 85,
  gradientHeight = 40,
  headlineFontSize = 80,
  bodyFontSize = 22,
  fontFamily = "Inter",
  textColor = "#FFFFFF",
  highlightColor = "",
  editable = false,
  onHeadlineChange,
  onBodyChange,
}) {
  // Resolve colors: prefer array, fallback to single
  const resolvedColors = gradientColors && gradientColors.length > 0
    ? gradientColors
    : [gradientColor];
  const scale = exportMode ? 1 : size / CANVAS;

  // Parse [orange]...[/orange] and **bold**
  function parseBody(text) {
    if (!text) return null;
    const parts = [];
    const regex = /\*\*(.*?)\*\*|\[orange\](.*?)\[\/orange\]/g;
    let lastIdx = 0;
    let match;
    let key = 0;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIdx)
        parts.push(<span key={key++}>{text.slice(lastIdx, match.index)}</span>);
      if (match[1] !== undefined)
        parts.push(<strong key={key++} style={{ fontWeight: 700, fontStyle: "italic" }}>{match[1]}</strong>);
      else if (match[2] !== undefined)
        parts.push(<span key={key++} style={{ color: "#F5A623", fontWeight: 600, fontStyle: "italic" }}>{match[2]}</span>);
      lastIdx = match.index + match[0].length;
    }
    if (lastIdx < text.length) parts.push(<span key={key++}>{text.slice(lastIdx)}</span>);
    return parts;
  }

  return (
    <div style={{ width: size, height: size, overflow: "hidden", flexShrink: 0 }}>
      <div
        ref={previewRef}
        data-template-preview
        style={{
          width: CANVAS,
          height: CANVAS,
          transform: exportMode ? "none" : `scale(${scale})`,
          transformOrigin: "top left",
          position: "relative",
          overflow: "hidden",
          background: "#ffffff",
          fontFamily: `'${fontFamily}','Inter','Segoe UI',sans-serif`,
        }}
      >
        {/* ════ LAYER 0: Full template image as base (when NO photo) ════ */}
        {templateImageUrl && !mediaUrl && (
          <img
            src={templateImageUrl}
            alt="Template"
            crossOrigin="anonymous"
            style={{
              position: "absolute",
              top: 0, left: 0,
              width: CANVAS, height: CANVAS,
              display: "block",
              zIndex: 0,
            }}
          />
        )}

        {/* ════ HEADER: Template top 190px (17.6%) ════ */}
        {templateImageUrl && (
          <img
            src={templateImageUrl}
            alt="Header"
            crossOrigin="anonymous"
            style={{
              position: "absolute",
              top: 0, left: 0,
              width: CANVAS, height: CANVAS,
              clipPath: "inset(0 0 82.4% 0)",
              display: "block",
              zIndex: 10,
            }}
          />
        )}

        {/* ════ FOOTER: Template bottom 70px (from 1010px = 93.5%) ════ */}
        {templateImageUrl && (
          <img
            src={templateImageUrl}
            alt="Footer"
            crossOrigin="anonymous"
            style={{
              position: "absolute",
              top: 0, left: 0,
              width: CANVAS, height: CANVAS,
              clipPath: "inset(93.5% 0 0 0)",
              display: "block",
              zIndex: 10,
            }}
          />
        )}

        {/* ════ Placeholder header/footer (no template image) ════ */}
        {!templateImageUrl && (
          <>
            <div style={{
              position: "absolute", top: 0, left: 0,
              width: "100%", height: 190,
              background: "#fff", borderBottom: "1.5px solid #e0e0e0",
              display: "flex", alignItems: "center", justifyContent: "center",
              zIndex: 10, color: "#9ca3af", fontSize: 14,
            }}>Header Zone</div>
            <div style={{
              position: "absolute", bottom: 0, left: 0,
              width: "100%", height: 70,
              background: "#fff", borderTop: "1.5px solid #e0e0e0",
              display: "flex", alignItems: "center", justifyContent: "center",
              zIndex: 10, color: "#6B7280", fontSize: 13, fontStyle: "italic",
            }}>{footerText}</div>
          </>
        )}

        {/* ════ CONTENT ZONE: Photo + Gradient + Text ════ */}
        {/* Photo zone: top=190, left=30, right=1050, bottom=1010 */}
        <div style={{
          position: "absolute",
          top: 190,        /* photo zone top */
          left: 30,        /* 30px left margin */
          width: 1020,     /* 1050 - 30 */
          height: 820,     /* 1010 - 190 */
          overflow: "hidden",
          zIndex: 2,
        }}>
          {/* Photo / Video — fills the content zone */}
          {mediaUrl && (
            mediaType === "video" ? (
              <video
                src={mediaUrl}
                muted loop autoPlay playsInline
                style={{
                  position: "absolute",
                  top: 0, left: 0,
                  width: "100%", height: "100%",
                  objectFit: "cover",
                  objectPosition: `${mediaPosition.x}% ${mediaPosition.y}%`,
                  display: "block",
                }}
              />
            ) : (
              <img
                src={mediaUrl}
                alt="Media"
                crossOrigin="anonymous"
                style={{
                  position: "absolute",
                  top: 0, left: 0,
                  width: "100%", height: "100%",
                  objectFit: "cover",
                  objectPosition: `${mediaPosition.x}% ${mediaPosition.y}%`,
                  display: "block",
                }}
              />
            )
          )}

          {/* Gradient overlay — ONLY when photo is uploaded */}
          {mediaUrl && (
              <div style={{
                position: "absolute",
                bottom: 0, left: 0, right: 0,
                height: `${gradientHeight}%`,
                background: buildMultiColorGradient(resolvedColors, gradientOpacity),
                pointerEvents: "none",
                zIndex: 1,
              }} />
          )}

          {/* Text overlay — inside content zone at bottom */}
          {(headlineText || bodyText) && mediaUrl && (
            <div style={{
              position: "absolute",
              bottom: 20,
              left: 28, right: 28,
              zIndex: 2,
              textAlign: "left",
            }}>
              <div style={{
                color: textColor || "#ffffff",
                fontSize: bodyFontSize,
                lineHeight: 1.5,
                fontWeight: 700,
                textShadow: "0 2px 8px rgba(0,0,0,0.5)",
                fontFamily: `'${fontFamily}','Inter',sans-serif`,
              }}>
                {headlineText && (
                  <span style={{
                    fontSize: headlineFontSize,
                    fontWeight: 900,
                    lineHeight: 1,
                    verticalAlign: "baseline",
                    background: highlightColor ? highlightColor : "none",
                    padding: highlightColor ? "2px 8px" : 0,
                    borderRadius: highlightColor ? 4 : 0,
                  }}>
                    {editable ? (
                      <span
                        contentEditable
                        suppressContentEditableWarning
                        onBlur={e => onHeadlineChange?.(e.target.innerText)}
                        style={{ outline: "none", cursor: "text" }}
                      >{headlineText}</span>
                    ) : headlineText}
                  </span>
                )}
                {headlineText && bodyText && " "}
                {bodyText && (
                  editable ? (
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={e => onBodyChange?.(e.target.innerText)}
                      style={{
                        outline: "none", cursor: "text",
                        background: highlightColor ? highlightColor : "none",
                        padding: highlightColor ? "2px 6px" : 0,
                        borderRadius: highlightColor ? 4 : 0,
                      }}
                    >{parseBody(bodyText)}</span>
                  ) : (
                    <span style={{
                      background: highlightColor ? highlightColor : "none",
                      padding: highlightColor ? "2px 6px" : 0,
                      borderRadius: highlightColor ? 4 : 0,
                    }}>{parseBody(bodyText)}</span>
                  )
                )}
              </div>
            </div>
          )}

          {/* Placeholder when no media */}
          {!mediaUrl && !templateImageUrl && (
            <div style={{
              width: "100%", height: "100%",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "linear-gradient(to bottom, #fff 0%, #cce0ff 60%, #1A56FF 100%)",
              color: "#9ca3af", fontSize: 18,
            }}>Photo / Video Zone</div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel-level canvas compositor for HIGH QUALITY export.
 *
 * Uses pixel-level compositing:
 *   1. Render template at full resolution → extract pixel data
 *   2. Render user photo cover-fit into zone + gradient overlay → extract pixel data
 *   3. In the photo zone: use photo pixel; outside: use template pixel
 *   4. Draw text overlay (headline + body) at bottom of content zone
 *
 * Photo zone: PY0=190, PY1=1010, PX0=30, PX1=1050 (in 1080-coords, scaled)
 */
export function compositeTemplateWithPhoto(templateImageUrl, photoUrl, options = {}) {
  const {
    scale = 1,
    gradientColor = "#0050C8",
    gradientColors,
    gradientOpacity = 85,
    gradientHeight = 40,
    headlineText = "",
    bodyText = "",
    fontFamily = "Inter",
    headlineFontSize = 80,
    bodyFontSize = 22,
    textColor = "#FFFFFF",
    highlightColor = "",
  } = options;

  // Resolve colors: prefer array, fallback to single
  const resolvedColors = gradientColors && gradientColors.length > 0
    ? gradientColors
    : [gradientColor];

  return new Promise((resolve) => {
    const loadImg = (src) => new Promise((res) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = src;
    });

    Promise.all([loadImg(templateImageUrl), loadImg(photoUrl)]).then(([tImg, uImg]) => {
      if (!tImg) { resolve(null); return; }

      const W = CANVAS * scale;
      const H = CANVAS * scale;

      // Photo zone bounds (1080-coords scaled)
      const PY0 = Math.round(190 * scale);
      const PY1 = Math.round(1010 * scale);
      const PX0 = Math.round(30 * scale);
      const PX1 = Math.round((1080 - 30) * scale);

      // ── Render template ──
      const tc = document.createElement("canvas");
      tc.width = W; tc.height = H;
      const tCtx = tc.getContext("2d", { willReadFrequently: true });
      tCtx.imageSmoothingEnabled = true;
      tCtx.imageSmoothingQuality = "high";
      tCtx.fillStyle = "#fff";
      tCtx.fillRect(0, 0, W, H);
      tCtx.drawImage(tImg, 0, 0, W, H);
      const tPx = tCtx.getImageData(0, 0, W, H).data;

      // ── Render user photo cover-fit into zone + gradient ──
      const pc = document.createElement("canvas");
      pc.width = W; pc.height = H;
      const pCtx = pc.getContext("2d", { willReadFrequently: true });
      pCtx.imageSmoothingEnabled = true;
      pCtx.imageSmoothingQuality = "high";
      pCtx.fillStyle = "#fff";
      pCtx.fillRect(0, 0, W, H);

      if (uImg) {
        const zW = PX1 - PX0, zH = PY1 - PY0;
        const ia = uImg.width / uImg.height;
        const za = zW / zH;
        let dw, dh, dx, dy;
        if (ia > za) {
          dh = zH; dw = dh * ia;
          dx = PX0 + (zW - dw) / 2; dy = PY0;
        } else {
          dw = zW; dh = dw / ia;
          dx = PX0; dy = PY0 + (zH - dh) / 2;
        }
        pCtx.save();
        pCtx.beginPath();
        pCtx.rect(PX0, PY0, zW, zH);
        pCtx.clip();
        pCtx.drawImage(uImg, dx, dy, dw, dh);
        pCtx.restore();
      }

      // Gradient overlay on the photo canvas (supports multi-color)
      if (uImg) {
        const zW = PX1 - PX0, zH = PY1 - PY0;
        const gH = Math.round(zH * (gradientHeight / 100));
        const gBottom = PY0 + zH;
        const gTop2 = gBottom - gH;
        const grad = pCtx.createLinearGradient(0, gBottom, 0, gTop2);
        const alpha = gradientOpacity / 100;

        if (resolvedColors.length === 1) {
          const gc = hexToRgb(resolvedColors[0]);
          grad.addColorStop(0, `rgba(${gc.r},${gc.g},${gc.b},${alpha})`);
          grad.addColorStop(0.4, `rgba(${gc.r},${gc.g},${gc.b},${alpha / 2})`);
          grad.addColorStop(1, `rgba(${gc.r},${gc.g},${gc.b},0)`);
        } else {
          // Multi-color: distribute colors across bottom portion, fade to transparent at top
          const count = resolvedColors.length;
          for (let i = 0; i < count; i++) {
            const gc = hexToRgb(resolvedColors[i]);
            const pct = (i / (count - 1)) * 0.6; // spread across bottom 60% of gradient
            const a = alpha * (1 - pct); // fade towards top
            grad.addColorStop(pct, `rgba(${gc.r},${gc.g},${gc.b},${Math.max(0, a)})`);
          }
          grad.addColorStop(1, `rgba(0,0,0,0)`);
        }

        pCtx.save();
        pCtx.beginPath();
        pCtx.rect(PX0, PY0, zW, zH);
        pCtx.clip();
        pCtx.fillStyle = grad;
        pCtx.fillRect(PX0, gTop2, zW, gH);
        pCtx.restore();
      }

      const pPx = pCtx.getImageData(0, 0, W, H).data;

      // ── Pixel-level composite ──
      // In photo zone: always use photo+gradient; outside zone: use template
      const out = document.createElement("canvas");
      out.width = W; out.height = H;
      const oCtx = out.getContext("2d", { willReadFrequently: true });
      const result = oCtx.createImageData(W, H);
      const rd = result.data;

      for (let y = 0; y < H; y++) {
        const inY = y >= PY0 && y <= PY1;
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const inZone = inY && x >= PX0 && x < PX1;
          if (inZone) {
            rd[i] = pPx[i]; rd[i + 1] = pPx[i + 1]; rd[i + 2] = pPx[i + 2];
          } else {
            rd[i] = tPx[i]; rd[i + 1] = tPx[i + 1]; rd[i + 2] = tPx[i + 2];
          }
          rd[i + 3] = 255;
        }
      }

      oCtx.putImageData(result, 0, 0);

      // ── Draw text overlay (headline + body) ──
      if (headlineText || bodyText) {
        const zW = PX1 - PX0;
        const textLeft = PX0 + Math.round(28 * scale);
        const textRight = PX1 - Math.round(28 * scale);
        const textMaxW = textRight - textLeft;
        const textBottom = PY1 - Math.round(20 * scale);

        oCtx.save();
        oCtx.textBaseline = "bottom";
        oCtx.fillStyle = textColor || "#ffffff";
        oCtx.shadowColor = "rgba(0,0,0,0.5)";
        oCtx.shadowBlur = 8 * scale;
        oCtx.shadowOffsetY = 2 * scale;

        // Strip [orange]...[/orange] and **bold** markers for plain canvas text
        const stripFormatting = (t) => t.replace(/\[orange\](.*?)\[\/orange\]/g, '$1').replace(/\*\*(.*?)\*\*/g, '$1');

        // Build combined text: "HEADLINE body text..."
        const hText = headlineText || "";
        const bText = bodyText ? stripFormatting(bodyText) : "";
        const combined = (hText && bText) ? `${hText} ${bText}` : hText + bText;

        if (combined) {
          // Use word-wrapping with mixed sizes
          const hFS = Math.round(headlineFontSize * scale);
          const bFS = Math.round(bodyFontSize * scale);
          const lineH = Math.round(bFS * 1.5);

          // Simple approach: draw headline number first, then body text wrapping
          let cursorY = textBottom;

          if (bText) {
            // Word-wrap body text
            oCtx.font = `700 ${bFS}px '${fontFamily}', 'Inter', sans-serif`;
            const words = bText.split(/\s+/);
            const lines = [];
            let currentLine = "";
            for (const word of words) {
              const testLine = currentLine ? currentLine + " " + word : word;
              if (oCtx.measureText(testLine).width > textMaxW && currentLine) {
                lines.push(currentLine);
                currentLine = word;
              } else {
                currentLine = testLine;
              }
            }
            if (currentLine) lines.push(currentLine);

            // If headline exists, prepend it to first line
            if (hText && lines.length > 0) {
              // Measure headline width
              oCtx.font = `900 ${hFS}px '${fontFamily}', 'Inter', sans-serif`;
              const hW = oCtx.measureText(hText + " ").width;
              // Check if first line fits after headline
              oCtx.font = `700 ${bFS}px '${fontFamily}', 'Inter', sans-serif`;
              const firstLineW = oCtx.measureText(lines[0]).width;
              if (hW + firstLineW > textMaxW) {
                // headline on its own implicit space, body starts next line
                lines.unshift(""); // placeholder for headline line
              }
            }

            // Draw from bottom up
            cursorY = textBottom;
            for (let li = lines.length - 1; li >= 0; li--) {
              if (li === 0 && hText) {
                // Draw headline + first body line
                let xPos = textLeft;
                oCtx.font = `900 ${hFS}px '${fontFamily}', 'Inter', sans-serif`;
                oCtx.fillText(hText, xPos, cursorY);
                xPos += oCtx.measureText(hText + " ").width;
                if (lines[0]) {
                  oCtx.font = `700 ${bFS}px '${fontFamily}', 'Inter', sans-serif`;
                  oCtx.fillText(lines[0], xPos, cursorY);
                }
              } else {
                oCtx.font = `700 ${bFS}px '${fontFamily}', 'Inter', sans-serif`;
                // Draw highlight rectangle behind body text line
                if (highlightColor) {
                  const lineW = oCtx.measureText(lines[li]).width;
                  oCtx.save();
                  oCtx.shadowBlur = 0; oCtx.shadowOffsetY = 0;
                  oCtx.fillStyle = highlightColor;
                  oCtx.fillRect(textLeft - 4 * scale, cursorY - bFS, lineW + 8 * scale, bFS * 1.3);
                  oCtx.restore();
                  oCtx.fillStyle = textColor || "#ffffff";
                }
                oCtx.fillText(lines[li], textLeft, cursorY);
              }
              cursorY -= lineH;
            }
          } else if (hText) {
            // Headline only
            const hFS2 = Math.round(headlineFontSize * scale);
            oCtx.font = `900 ${hFS2}px '${fontFamily}', 'Inter', sans-serif`;
            oCtx.fillText(hText, textLeft, textBottom);
          }
        }
        oCtx.restore();
      }

      resolve(out.toDataURL("image/png"));
    });
  });
}
