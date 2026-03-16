import TemplatePreview from "./TemplatePreview";

/**
 * TemplateCard — shows template image as thumbnail with Use/Edit/Delete
 */
export default function TemplateCard({ template, onUse, onEdit, onDelete }) {
  return (
    <div className="group relative bg-gray-900/60 backdrop-blur-md border border-gray-700/50 rounded-2xl overflow-hidden transition-all duration-300 hover:border-cyan-500/40 hover:shadow-lg hover:shadow-cyan-500/10">
      {/* Thumbnail — show actual template image */}
      <div className="w-[200px] h-[200px] overflow-hidden relative bg-gray-800">
        {template.templateImageUrl ? (
          <img
            src={template.templateImageUrl}
            alt={template.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div style={{ width: 200, height: 200, overflow: "hidden" }}>
            <TemplatePreview templateImageUrl="" size={200} />
          </div>
        )}
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-2">
          <button
            onClick={() => onUse?.(template)}
            className="px-3 py-1.5 bg-cyan-500 text-white text-xs font-semibold rounded-lg hover:bg-cyan-400 transition-colors"
          >
            Use
          </button>
          <button
            onClick={() => onEdit?.(template)}
            className="px-3 py-1.5 bg-gray-600 text-white text-xs font-semibold rounded-lg hover:bg-gray-500 transition-colors"
          >
            Edit
          </button>
          <button
            onClick={() => onDelete?.(template)}
            className="px-3 py-1.5 bg-red-500/80 text-white text-xs font-semibold rounded-lg hover:bg-red-500 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Name */}
      <div className="p-3 border-t border-gray-700/40">
        <p className="text-sm text-gray-300 font-medium truncate">
          {template.name || "Untitled Template"}
        </p>
        <p className="text-xs text-gray-500 mt-1">
          {template.createdAt ? new Date(template.createdAt).toLocaleDateString() : ""}
        </p>
      </div>
    </div>
  );
}
