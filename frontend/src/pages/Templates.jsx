import { useState, useEffect, useCallback } from "react";
import TemplateCard from "../components/TemplateCard";
import TemplateBuilderModal from "../components/TemplateBuilderModal";
import PostCreator from "../components/PostCreator";

/**
 * Templates page — /templates route
 * Shows "My Templates" grid, "+ Add Template" button,
 * manages builder modal and post creator state
 */
export default function Templates() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [usingTemplate, setUsingTemplate] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Fetch templates
  const fetchTemplates = useCallback(async () => {
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      setTemplates(data);
    } catch (err) {
      console.error("Failed to fetch templates:", err);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  // Save/update template
  async function handleSave(templateData, editId) {
    if (editId) {
      await fetch(`/api/templates/${editId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateData),
      });
    } else {
      await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateData),
      });
    }
    setShowBuilder(false);
    setEditingTemplate(null);
    fetchTemplates();
  }

  // Delete template
  async function handleDelete(template) {
    await fetch(`/api/templates/${template.id}`, { method: "DELETE" });
    setDeleteConfirm(null);
    fetchTemplates();
  }

  return (
    <div className="min-h-screen bg-[#050810] text-gray-200 relative overflow-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-[#050810] via-[#070d1f] to-[#06091a]" />
        <div className="absolute inset-0" style={{
          backgroundImage: "linear-gradient(rgba(0,200,255,0.035) 1px,transparent 1px),linear-gradient(90deg,rgba(0,200,255,0.035) 1px,transparent 1px)",
          backgroundSize: "52px 52px",
        }} />
        <div className="absolute -top-[20%] -left-[12%] w-[700px] h-[700px] rounded-full bg-[radial-gradient(circle,rgba(0,180,255,0.1)_0%,transparent_62%)]" />
        <div className="absolute -bottom-[15%] -right-[8%] w-[500px] h-[500px] rounded-full bg-[radial-gradient(circle,rgba(120,70,255,0.09)_0%,transparent_62%)]" />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <a
                href="/"
                className="text-cyan-400/50 hover:text-cyan-400 text-sm transition-colors"
              >
                ← Back to Home
              </a>
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-white via-blue-200 to-cyan-400 bg-clip-text text-transparent font-[Space_Grotesk]">
              Template Studio
            </h1>
            <p className="text-gray-500 text-sm mt-2">
              Create and manage post templates · 1080×1080 canvas · Export at up to 4K
            </p>
          </div>
          <button
            onClick={() => { setEditingTemplate(null); setShowBuilder(true); }}
            className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-bold rounded-xl hover:from-cyan-400 hover:to-purple-400 transition-all text-sm shadow-lg shadow-cyan-500/20"
          >
            + Add Template
          </button>
        </div>

        {/* Templates grid */}
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="w-10 h-10 border-2 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
          </div>
        ) : templates.length === 0 ? (
          <div className="text-center py-32">
            <p className="text-6xl mb-6 opacity-30">📐</p>
            <h3 className="text-xl font-semibold text-gray-400 mb-3 font-[Space_Grotesk]">No templates yet</h3>
            <p className="text-gray-600 text-sm mb-6">Create your first template to get started</p>
            <button
              onClick={() => { setEditingTemplate(null); setShowBuilder(true); }}
              className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-bold rounded-xl hover:from-cyan-400 hover:to-purple-400 transition-all text-sm"
            >
              + Create Template
            </button>
          </div>
        ) : (
          <div>
            <h2 className="text-lg font-semibold text-gray-300 mb-4 flex items-center gap-2">
              <span className="text-[10px] font-bold text-cyan-400/60 uppercase tracking-widest">My Templates</span>
              <span className="text-xs text-gray-600">({templates.length})</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {templates.map(t => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  onUse={t => setUsingTemplate(t)}
                  onEdit={t => { setEditingTemplate(t); setShowBuilder(true); }}
                  onDelete={t => setDeleteConfirm(t)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Builder Modal */}
      {showBuilder && (
        <TemplateBuilderModal
          editTemplate={editingTemplate}
          onClose={() => { setShowBuilder(false); setEditingTemplate(null); }}
          onSave={handleSave}
        />
      )}

      {/* Post Creator */}
      {usingTemplate && (
        <PostCreator
          template={usingTemplate}
          onClose={() => setUsingTemplate(null)}
          onQueue={() => {
            setUsingTemplate(null);
            alert("Added to queue!");
          }}
        />
      )}

      {/* Delete confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-700/60 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-3">Delete Template?</h3>
            <p className="text-gray-400 text-sm mb-6">
              Are you sure you want to delete <strong className="text-gray-200">"{deleteConfirm.name}"</strong>? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-600/40 text-gray-400 text-sm font-medium hover:border-gray-500 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 py-2.5 rounded-xl bg-red-500/80 text-white text-sm font-bold hover:bg-red-500 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
