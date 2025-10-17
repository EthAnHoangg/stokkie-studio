import { supabase } from '../lib/supabase';
import type { ProjectSnapshot } from './projectService';

export interface ProjectVersion {
  id: string;
  project_id: string;
  version_number: number;
  snapshot: ProjectSnapshot;
  created_by: string | null;
  created_at: string;
  label: string | null;
  user?: {
    email: string;
    user_metadata?: {
      name?: string;
    };
  };
}

export const versionService = {
  async saveVersion(
    projectId: string,
    snapshot: ProjectSnapshot,
    label?: string
  ): Promise<{ data: ProjectVersion | null; error: Error | null }> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        return { data: null, error: new Error('User not authenticated') };
      }

      // Get the latest version number
      const { data: latestVersion } = await supabase
        .from('project_versions')
        .select('version_number')
        .eq('project_id', projectId)
        .order('version_number', { ascending: false })
        .limit(1)
        .single();

      const nextVersionNumber = (latestVersion?.version_number ?? -1) + 1;

      const { data, error } = await supabase
        .from('project_versions')
        .insert({
          project_id: projectId,
          version_number: nextVersionNumber,
          snapshot,
          created_by: user.user.id,
          label,
        })
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getVersions(projectId: string, limit = 50): Promise<{ data: ProjectVersion[] | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('project_versions')
        .select('*, user:created_by(email, user_metadata)')
        .eq('project_id', projectId)
        .order('version_number', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getVersion(projectId: string, versionNumber: number): Promise<{ data: ProjectVersion | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('project_versions')
        .select('*, user:created_by(email, user_metadata)')
        .eq('project_id', projectId)
        .eq('version_number', versionNumber)
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getLatestVersion(projectId: string): Promise<{ data: ProjectVersion | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('project_versions')
        .select('*, user:created_by(email, user_metadata)')
        .eq('project_id', projectId)
        .order('version_number', { ascending: false })
        .limit(1)
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async deleteOldVersions(projectId: string, keepCount = 50): Promise<{ error: Error | null }> {
    try {
      // Get versions to delete (keep only the latest keepCount versions)
      const { data: versions } = await supabase
        .from('project_versions')
        .select('id, version_number')
        .eq('project_id', projectId)
        .order('version_number', { ascending: false })
        .range(keepCount, 1000); // Delete everything after keepCount

      if (versions && versions.length > 0) {
        const idsToDelete = versions.map(v => v.id);
        const { error } = await supabase
          .from('project_versions')
          .delete()
          .in('id', idsToDelete);

        if (error) throw error;
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },
};

