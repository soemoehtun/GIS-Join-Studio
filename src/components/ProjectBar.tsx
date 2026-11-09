// ============================================================
// ProjectBar — save / open / import / export projects
// ============================================================

import { useEffect, useRef, useState } from "react";
import type { GisProject } from "@/types";
import { saveProject, listProjects, loadProject, deleteProject, exportProjectFile, importProjectFile } from "@/lib/project-db";

interface Props {
  current: GisProject;
  onLoad: (p: GisProject) => void;
  onFlash: (msg: string) => void;
}

const SaveIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" />
  </svg>
);
const FolderIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
);
const ExportIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export default function ProjectBar({ current, onLoad, onFlash }: Props) {
  const [projects, setProjects] = useState<GisProject[]>([]);
  const [open, setOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) listProjects().then(setProjects);
  }, [open]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSave = async () => {
    await saveProject(current);
    onFlash(`Project "${current.name}" saved`);
    if (open) listProjects().then(setProjects);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleImportFile = async (file: File) => {
    try {
      const p = await importProjectFile(file);
      onLoad(p);
      setOpen(false);
      onFlash(`Imported project "${p.name}"`);
    } catch {
      onFlash("Invalid .gisjoin file");
    }
  };

  return (
    <div className="project-bar" ref={panelRef}>
      <button className="secondary-button" onClick={handleSave} title="Save project to browser storage">
        <SaveIcon /> Save
      </button>
      <button className="secondary-button" onClick={() => setOpen((v) => !v)} title="Open / manage projects">
        <FolderIcon /> Projects
      </button>
      <button className="secondary-button" onClick={() => exportProjectFile(current)} title="Export .gisjoin file">
        <ExportIcon /> Export
      </button>
      <button className="secondary-button" onClick={() => fileRef.current?.click()} title="Import .gisjoin file">
        ↑ Import
      </button>
      <input ref={fileRef} type="file" accept=".gisjoin" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImportFile(f); e.target.value = ""; }} />

      {open && (
        <div className="project-dropdown">
          <div className="project-dropdown-title">Saved Projects</div>
          {projects.length === 0 && <p className="field-help" style={{ padding: "8px 12px" }}>No saved projects yet.</p>}
          {projects.map((p) => (
            <div key={p.id} className="project-row" onClick={() => { loadProject(p.id).then((loaded) => { if (loaded) { onLoad(loaded); setOpen(false); onFlash(`Opened "${loaded.name}"`); } }); }}>
              <div>
                <strong>{p.name}</strong>
                <span>{p.layers.length} layer{p.layers.length !== 1 ? "s" : ""} · {new Date(p.updatedAt).toLocaleDateString()}</span>
              </div>
              <button className="danger" onClick={(e) => handleDelete(p.id, e)} title="Delete">✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
