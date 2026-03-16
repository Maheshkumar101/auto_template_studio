/**
 * TemplateHeader — renders the 1080px-wide header zone (135px tall)
 *
 * Left:  Ministry of Communications logo + text
 * Right: 4 logos in a row — TCOE India, medal, SMPS Electric, OptCELL GLOBAL
 *
 * All logos from the uploaded template image are clipped.
 * If you have direct logo image URLs, they render here.
 * Otherwise the header is clipped from the full template image.
 */
export default function TemplateHeader({ templateImageUrl, leftLogoUrl, rightLogoUrls }) {
  // If we have the full template image, clip just the header from it
  if (templateImageUrl && !leftLogoUrl) {
    return (
      <div
        style={{
          width: 1080,
          height: 135,
          flexShrink: 0,
          overflow: "hidden",
          position: "relative",
          background: "#ffffff",
          borderBottom: "1.5px solid #e0e0e0",
        }}
      >
        <img
          src={templateImageUrl}
          alt="Header"
          crossOrigin="anonymous"
          style={{
            width: 1080,
            height: 1080,
            objectFit: "none",
            objectPosition: "0px 0px",
            display: "block",
            position: "absolute",
            top: 0,
            left: 0,
          }}
        />
      </div>
    );
  }

  // Fallback: placeholder header
  return (
    <div
      style={{
        width: 1080,
        height: 135,
        flexShrink: 0,
        background: "#ffffff",
        borderBottom: "1.5px solid #e0e0e0",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "0 24px",
        boxSizing: "border-box",
        overflow: "visible",
      }}
    >
      {/* Left logo group */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {leftLogoUrl ? (
          <img
            src={leftLogoUrl}
            alt="Left Logo"
            crossOrigin="anonymous"
            style={{ maxHeight: 48, width: "auto", objectFit: "contain", flexShrink: 0 }}
          />
        ) : (
          <div style={{
            width: 140, height: 48, background: "#f3f4f6", borderRadius: 6,
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#9ca3af", fontSize: 11,
          }}>Ministry Logo</div>
        )}
      </div>

      {/* Right logo group */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0, marginRight: 24 }}>
        {rightLogoUrls && rightLogoUrls.length > 0
          ? rightLogoUrls.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`Logo ${i + 1}`}
                crossOrigin="anonymous"
                style={{ maxHeight: 48, width: "auto", objectFit: "contain", flexShrink: 0 }}
              />
            ))
          : [1, 2, 3, 4].map(i => (
              <div key={i} style={{
                width: 60, height: 40, background: "#f3f4f6", borderRadius: 4,
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#d1d5db", fontSize: 9, flexShrink: 0,
              }}>Logo {i}</div>
            ))
        }
      </div>
    </div>
  );
}
