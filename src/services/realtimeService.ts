import { supabase } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface CursorPosition {
  x: number;
  y: number;
  userId: string;
  userName: string;
  userColor: string;
}

export interface SelectionState {
  nodeIds: string[];
  userId: string;
  userName: string;
  userColor: string;
}

export interface PresenceState {
  userId: string;
  userName: string;
  userColor: string;
  cursor?: { x: number; y: number };
  selectedNodeIds?: string[];
  lastSeen: number;
}

export const realtimeService = {
  joinProject(
    projectId: string,
    user: { id: string; name: string; color: string }
  ): RealtimeChannel {
    const channel = supabase.channel(`project:${projectId}`, {
      config: {
        presence: {
          key: user.id,
        },
        broadcast: {
          self: false, // Don't receive own broadcasts
        },
      },
    });

    // Track presence
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      console.log('Presence state:', state);
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        // Send initial presence
        await channel.track({
          userId: user.id,
          userName: user.name,
          userColor: user.color,
          lastSeen: Date.now(),
        });
      }
    });

    return channel;
  },

  async broadcastCursor(channel: RealtimeChannel, cursor: CursorPosition): Promise<void> {
    await channel.send({
      type: 'broadcast',
      event: 'cursor-move',
      payload: cursor,
    });
  },

  async broadcastSelection(channel: RealtimeChannel, selection: SelectionState): Promise<void> {
    await channel.send({
      type: 'broadcast',
      event: 'selection-change',
      payload: selection,
    });
  },

  async updatePresence(channel: RealtimeChannel, updates: Partial<PresenceState>): Promise<void> {
    await channel.track({
      ...updates,
      lastSeen: Date.now(),
    });
  },

  listenToCursor(channel: RealtimeChannel, callback: (cursor: CursorPosition) => void): void {
    channel.on('broadcast', { event: 'cursor-move' }, ({ payload }) => {
      callback(payload as CursorPosition);
    });
  },

  listenToSelection(channel: RealtimeChannel, callback: (selection: SelectionState) => void): void {
    channel.on('broadcast', { event: 'selection-change' }, ({ payload }) => {
      callback(payload as SelectionState);
    });
  },

  listenToPresence(
    channel: RealtimeChannel,
    callback: (presenceState: Record<string, PresenceState[]>) => void
  ): void {
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      callback(state as Record<string, PresenceState[]>);
    });

    channel.on('presence', { event: 'join' }, ({ newPresences }) => {
      console.log('User joined:', newPresences);
      const state = channel.presenceState();
      callback(state as Record<string, PresenceState[]>);
    });

    channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
      console.log('User left:', leftPresences);
      const state = channel.presenceState();
      callback(state as Record<string, PresenceState[]>);
    });
  },

  async broadcastYjsUpdate(channel: RealtimeChannel, update: Uint8Array): Promise<void> {
    const encoded = btoa(String.fromCharCode(...update));
    await channel.send({
      type: 'broadcast',
      event: 'yjs-update',
      payload: { update: encoded },
    });
  },

  listenToYjsUpdates(channel: RealtimeChannel, callback: (update: Uint8Array) => void): void {
    channel.on('broadcast', { event: 'yjs-update' }, ({ payload }) => {
      const decoded = Uint8Array.from(atob(payload.update), (c) => c.charCodeAt(0));
      callback(decoded);
    });
  },

  leaveProject(channel: RealtimeChannel): void {
    supabase.removeChannel(channel);
  },
};

