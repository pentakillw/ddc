import React from 'react';
import { ProjectsSettingsClient } from '@/components/settings/projects-settings-client';
import { getTenantProfiles, getWorkspaceContext } from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function ProjectsSettingsPage() {
  const [ctx, profiles] = await Promise.all([
    getWorkspaceContext(),
    getTenantProfiles(),
  ]);

  return (
    <ProjectsSettingsClient
      initialProjects={ctx.projects}
      initialFronts={ctx.fronts}
      profiles={profiles}
    />
  );
}
