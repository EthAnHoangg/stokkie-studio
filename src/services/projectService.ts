import { supabase } from '../lib/supabase';

export interface Project {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  thumbnail: string | null;
  is_public: boolean;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: 'owner' | 'editor' | 'viewer';
  invited_at: string;
  user?: {
    email: string;
    user_metadata?: {
      name?: string;
    };
  };
}

export interface ProjectSnapshot {
  nodes: any[];
  connections: any[];
  viewport?: {
    zoom: number;
    panX: number;
    panY: number;
  };
}

export const projectService = {
  async createProject(name: string, initialSnapshot?: ProjectSnapshot): Promise<{ data: Project | null; error: Error | null }> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        return { data: null, error: new Error('User not authenticated') };
      }

      const { data, error } = await supabase
        .from('projects')
        .insert({
          name,
          owner_id: user.user.id,
        })
        .select()
        .single();

      if (error) throw error;

      // Save initial snapshot as version 0
      if (initialSnapshot && data) {
        const { error: versionError } = await supabase
          .from('project_versions')
          .insert({
            project_id: data.id,
            version_number: 0,
            snapshot: initialSnapshot,
            created_by: user.user.id,
            label: 'Initial version',
          });

        if (versionError) console.error('Failed to save initial version:', versionError);
      }

      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getProject(projectId: string): Promise<{ data: Project | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async updateProject(projectId: string, updates: Partial<Pick<Project, 'name' | 'thumbnail' | 'is_public'>>): Promise<{ data: Project | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('projects')
        .update(updates)
        .eq('id', projectId)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async deleteProject(projectId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', projectId);

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },

  async listUserProjects(): Promise<{ data: Project[] | null; error: Error | null }> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        return { data: null, error: new Error('User not authenticated') };
      }

      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .or(`owner_id.eq.${user.user.id},is_public.eq.true`)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async shareProject(projectId: string, userEmail: string, role: 'editor' | 'viewer' = 'viewer'): Promise<{ error: Error | null }> {
    try {
      // First, find the user by email
      const { data: userData, error: userError } = await supabase
        .from('auth.users')
        .select('id')
        .eq('email', userEmail)
        .single();

      if (userError) {
        // User doesn't exist, send invite email (implement later)
        throw new Error('User not found. Invite functionality coming soon.');
      }

      const { error } = await supabase
        .from('project_members')
        .insert({
          project_id: projectId,
          user_id: userData.id,
          role,
        });

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },

  async removeProjectMember(projectId: string, userId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('project_members')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', userId);

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },

  async getProjectMembers(projectId: string): Promise<{ data: ProjectMember[] | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('project_members')
        .select('*, user:user_id(email, user_metadata)')
        .eq('project_id', projectId);

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getUserRole(projectId: string): Promise<{ role: 'owner' | 'editor' | 'viewer' | null; error: Error | null }> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        return { role: null, error: new Error('User not authenticated') };
      }

      // Check if owner
      const { data: project } = await supabase
        .from('projects')
        .select('owner_id')
        .eq('id', projectId)
        .single();

      if (project?.owner_id === user.user.id) {
        return { role: 'owner', error: null };
      }

      // Check project_members
      const { data: member } = await supabase
        .from('project_members')
        .select('role')
        .eq('project_id', projectId)
        .eq('user_id', user.user.id)
        .single();

      return { role: member?.role || null, error: null };
    } catch (error) {
      return { role: null, error: error as Error };
    }
  },
};

