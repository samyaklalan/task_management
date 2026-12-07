"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { Action, Project, ProjectFeature } from "@/types/api";

interface ProjectContextValue {
  project: Project;
  publicId: string;
  archived: boolean;
  /** Can the user do this here? Writes are always false in an archived project (A-9). */
  can: (feature: ProjectFeature, action: Action) => boolean;
  openTask: (number: number) => void;
  openCreateTask: (defaults?: { space_id?: number }) => void;
  teamCreateRequested: boolean;
  requestCreateTeam: () => void;
  clearTeamCreateRequest: () => void;
  spaceCreateRequested: boolean;
  requestCreateSpace: () => void;
  clearSpaceCreateRequest: () => void;
  settingsHasUnsavedChanges: boolean;
  reportSettingsUnsavedChanges: (unsaved: boolean) => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ value, children }: { value: ProjectContextValue; children: ReactNode }) {
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProjectContext(): ProjectContextValue {
  const context = useContext(ProjectContext);
  if (!context) throw new Error("useProjectContext must be used inside a project page");
  return context;
}

export function permissionChecker(project: Project) {
  const archived = project.status === "archived";
  return (feature: ProjectFeature, action: Action) =>
    Boolean(project.my_permissions[feature]?.[action]) && (action === "view" || !archived);
}
