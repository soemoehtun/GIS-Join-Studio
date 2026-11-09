// ============================================================
// Project persistence — IndexedDB (via Dexie) + .gisjoin file
// ============================================================

import Dexie, { type Table } from "dexie";
import type { GisProject } from "@/types";
import { saveAs } from "file-saver";

// ─── Database ─────────────────────────────────────────────

class GisDb extends Dexie {
  projects!: Table<GisProject>;

  constructor() {
    super("gis-join-studio");
    this.version(1).stores({ projects: "id,name,updatedAt" });
  }
}

export const db = new GisDb();

// ─── CRUD ─────────────────────────────────────────────────

export async function saveProject(project: GisProject): Promise<void> {
  await db.projects.put({ ...project, updatedAt: Date.now() });
}

export async function listProjects(): Promise<GisProject[]> {
  return db.projects.orderBy("updatedAt").reverse().toArray();
}

export async function loadProject(id: string): Promise<GisProject | undefined> {
  return db.projects.get(id);
}

export async function deleteProject(id: string): Promise<void> {
  await db.projects.delete(id);
}

// ─── File export / import ─────────────────────────────────

export function exportProjectFile(project: GisProject): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  saveAs(blob, `${project.name}.gisjoin`);
}

export async function importProjectFile(file: File): Promise<GisProject> {
  const text = await file.text();
  const project = JSON.parse(text) as GisProject;
  if (!project.id || !project.layers) throw new Error("Invalid .gisjoin file.");
  await saveProject(project);
  return project;
}
