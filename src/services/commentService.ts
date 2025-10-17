import { supabase } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface NodeComment {
  id: string;
  project_id: string;
  node_id: string;
  user_id: string;
  content: string;
  resolved: boolean;
  created_at: string;
  updated_at: string;
  user?: {
    email: string;
    user_metadata?: {
      name?: string;
      avatar_url?: string;
    };
  };
}

export const commentService = {
  async addComment(
    projectId: string,
    nodeId: string,
    content: string
  ): Promise<{ data: NodeComment | null; error: Error | null }> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        return { data: null, error: new Error('User not authenticated') };
      }

      const { data, error } = await supabase
        .from('node_comments')
        .insert({
          project_id: projectId,
          node_id: nodeId,
          user_id: user.user.id,
          content,
        })
        .select('*, user:user_id(email, user_metadata)')
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getNodeComments(projectId: string, nodeId?: string): Promise<{ data: NodeComment[] | null; error: Error | null }> {
    try {
      let query = supabase
        .from('node_comments')
        .select('*, user:user_id(email, user_metadata)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      if (nodeId) {
        query = query.eq('node_id', nodeId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async getProjectComments(projectId: string): Promise<{ data: NodeComment[] | null; error: Error | null }> {
    return this.getNodeComments(projectId);
  },

  async updateComment(
    commentId: string,
    updates: { content?: string; resolved?: boolean }
  ): Promise<{ data: NodeComment | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('node_comments')
        .update(updates)
        .eq('id', commentId)
        .select('*, user:user_id(email, user_metadata)')
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },

  async resolveComment(commentId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('node_comments')
        .update({ resolved: true })
        .eq('id', commentId);

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },

  async unresolveComment(commentId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('node_comments')
        .update({ resolved: false })
        .eq('id', commentId);

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },

  async deleteComment(commentId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('node_comments')
        .delete()
        .eq('id', commentId);

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  },

  subscribeToComments(
    projectId: string,
    callback: (comment: NodeComment, eventType: 'INSERT' | 'UPDATE' | 'DELETE') => void
  ): RealtimeChannel {
    const channel = supabase
      .channel(`comments:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'node_comments',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            callback(payload.new as NodeComment, payload.eventType);
          } else if (payload.eventType === 'DELETE') {
            callback(payload.old as NodeComment, payload.eventType);
          }
        }
      )
      .subscribe();

    return channel;
  },

  unsubscribe(channel: RealtimeChannel): void {
    supabase.removeChannel(channel);
  },
};

