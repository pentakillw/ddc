import React from 'react';
import { ProjectsSettingsClient } from '@/components/settings/projects-settings-client';
import {
  getProjectStandards,
  getStandardsCatalog,
  getTenantProfiles,
  getWorkspaceContext,
} from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function ProjectsSettingsPage() {
  const [ctx, profiles, standardsCatalog, projectStandards] = await Promise.all([
    getWorkspaceContext(),
    getTenantProfiles(),
    getStandardsCatalog(),
    getProjectStandards(),
  ]);

  return (
    <ProjectsSettingsClient
      initialProjects={ctx.projects}
      initialFronts={ctx.fronts}
      profiles={profiles}
      standardsCatalog={standardsCatalog}
      initialProjectStandards={projectStandards}
    />
  );
}
