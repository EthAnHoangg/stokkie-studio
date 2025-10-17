import { useEffect, useState, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { Awareness } from 'y-protocols/awareness';
import { supabase } from '../../../lib/supabase';
import { realtimeService } from '../../../services/realtimeService';
import { projectService, type ProjectSnapshot } from '../../../services/projectService';
import { versionService } from '../../../services/versionService';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface CollaborativeCanvasState {
  nodes: any[];
  connections: any[];
  remoteUsers: Array<{
    id: string;
    name: string;
    color: string;
    cursor?: { x: number; y: number };
    selectedNodeIds?: string[];
  }>;
  isConnected: boolean;
  updateNodes: (updater: (nodes: any[]) => any[]) => void;
  updateConnections: (updater: (connections: any[]) => any[]) => void;
  broadcastCursor: (x: number, y: number) => void;
  broadcastSelection: (nodeIds: string[]) => void;
  saveVersion: (label?: string) => Promise<void>;
  restoreVersion: (snapshot: ProjectSnapshot) => void;
}

const USER_COLORS = [
  '#3B82F6', // blue
  '#EF4444', // red
  '#10B981', // green
  '#F59E0B', // amber
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
];

function getUserColor(userId: string): string {
  const hash = userId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return USER_COLORS[hash % USER_COLORS.length];
}

export function useCollaborativeCanvas(
  projectId: string | null,
  userId: string | null,
  userName: string | null,
  enabled: boolean = true
): CollaborativeCanvasState {
  const [nodes, setNodes] = useState<any[]>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [remoteUsers, setRemoteUsers] = useState<CollaborativeCanvasState['remoteUsers']>([]);
  const [isConnected, setIsConnected] = useState(false);

  const ydocRef = useRef<Y.Doc | null>(null);
  const yjsNodesRef = useRef<Y.Array<any> | null>(null);
  const yjsConnectionsRef = useRef<Y.Array<any> | null>(null);
  const awarenessRef = useRef<Awareness | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const userColorRef = useRef<string>('');
  const throttleTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Yjs document
  useEffect(() => {
    if (!enabled || !projectId || !userId || !userName) {
      return;
    }

    const ydoc = new Y.Doc();
    const yjsNodes = ydoc.getArray<any>('nodes');
    const yjsConnections = ydoc.getArray<any>('connections');
    const awareness = new Awareness(ydoc);

    ydocRef.current = ydoc;
    yjsNodesRef.current = yjsNodes;
    yjsConnectionsRef.current = yjsConnections;
    awarenessRef.current = awareness;
    userColorRef.current = getUserColor(userId);

    // Load initial state from Supabase
    loadInitialState(projectId, yjsNodes, yjsConnections);

    // Set up Yjs change observers
    yjsNodes.observe(() => {
      setNodes(yjsNodes.toArray());
    });

    yjsConnections.observe(() => {
      setConnections(yjsConnections.toArray());
    });

    // Set up realtime channel
    const channel = realtimeService.joinProject(projectId, {
      id: userId,
      name: userName,
      color: userColorRef.current,
    });

    channelRef.current = channel;

    // Listen to Yjs updates from remote users
    realtimeService.listenToYjsUpdates(channel, (update) => {
      Y.applyUpdate(ydoc, update);
    });

    // Listen to presence changes
    realtimeService.listenToPresence(channel, (presenceState) => {
      const users = Object.values(presenceState)
        .flat()
        .filter((u: any) => u.userId !== userId)
        .map((u: any) => ({
          id: u.userId,
          name: u.userName,
          color: u.userColor,
          cursor: u.cursor,
          selectedNodeIds: u.selectedNodeIds,
        }));
      setRemoteUsers(users);
    });

    // Listen to cursor movements
    realtimeService.listenToCursor(channel, (cursorData) => {
      setRemoteUsers((prev) =>
        prev.map((u) =>
          u.id === cursorData.userId ? { ...u, cursor: { x: cursorData.x, y: cursorData.y } } : u
        )
      );
    });

    // Listen to selection changes
    realtimeService.listenToSelection(channel, (selectionData) => {
      setRemoteUsers((prev) =>
        prev.map((u) =>
          u.id === selectionData.userId ? { ...u, selectedNodeIds: selectionData.nodeIds } : u
        )
      );
    });

    // Broadcast Yjs updates to remote users
    ydoc.on('update', (update: Uint8Array, origin: any) => {
      // Don't broadcast updates that came from remote
      if (origin !== 'remote' && channelRef.current) {
        realtimeService.broadcastYjsUpdate(channelRef.current, update);
      }
    });

    setIsConnected(true);

    return () => {
      if (channelRef.current) {
        realtimeService.leaveProject(channelRef.current);
      }
      ydoc.destroy();
      setIsConnected(false);
    };
  }, [enabled, projectId, userId, userName]);

  const loadInitialState = async (
    projectId: string,
    yjsNodes: Y.Array<any>,
    yjsConnections: Y.Array<any>
  ) => {
    const { data: version } = await versionService.getLatestVersion(projectId);
    if (version?.snapshot) {
      const { nodes, connections } = version.snapshot;
      yjsNodes.insert(0, nodes || []);
      yjsConnections.insert(0, connections || []);
    }
  };

  const updateNodes = useCallback(
    (updater: (nodes: any[]) => any[]) => {
      if (!yjsNodesRef.current || !ydocRef.current) return;

      const currentNodes = yjsNodesRef.current.toArray();
      const updatedNodes = updater(currentNodes);

      // Replace all nodes
      ydocRef.current.transact(() => {
        yjsNodesRef.current!.delete(0, yjsNodesRef.current!.length);
        yjsNodesRef.current!.insert(0, updatedNodes);
      });
    },
    []
  );

  const updateConnections = useCallback(
    (updater: (connections: any[]) => any[]) => {
      if (!yjsConnectionsRef.current || !ydocRef.current) return;

      const currentConnections = yjsConnectionsRef.current.toArray();
      const updatedConnections = updater(currentConnections);

      // Replace all connections
      ydocRef.current.transact(() => {
        yjsConnectionsRef.current!.delete(0, yjsConnectionsRef.current!.length);
        yjsConnectionsRef.current!.insert(0, updatedConnections);
      });
    },
    []
  );

  const broadcastCursor = useCallback(
    (x: number, y: number) => {
      if (!channelRef.current || !userId || !userName) return;

      // Throttle cursor broadcasts to 60ms
      if (throttleTimerRef.current) {
        clearTimeout(throttleTimerRef.current);
      }

      throttleTimerRef.current = setTimeout(() => {
        realtimeService.broadcastCursor(channelRef.current!, {
          x,
          y,
          userId,
          userName,
          userColor: userColorRef.current,
        });

        // Also update presence
        realtimeService.updatePresence(channelRef.current!, {
          cursor: { x, y },
        });
      }, 60);
    },
    [userId, userName]
  );

  const broadcastSelection = useCallback(
    (nodeIds: string[]) => {
      if (!channelRef.current || !userId || !userName) return;

      realtimeService.broadcastSelection(channelRef.current, {
        nodeIds,
        userId,
        userName,
        userColor: userColorRef.current,
      });

      // Also update presence
      realtimeService.updatePresence(channelRef.current, {
        selectedNodeIds: nodeIds,
      });
    },
    [userId, userName]
  );

  const saveVersion = useCallback(
    async (label?: string) => {
      if (!projectId || !yjsNodesRef.current || !yjsConnectionsRef.current) return;

      const snapshot: ProjectSnapshot = {
        nodes: yjsNodesRef.current.toArray(),
        connections: yjsConnectionsRef.current.toArray(),
      };

      await versionService.saveVersion(projectId, snapshot, label);
    },
    [projectId]
  );

  const restoreVersion = useCallback(
    (snapshot: ProjectSnapshot) => {
      if (!ydocRef.current || !yjsNodesRef.current || !yjsConnectionsRef.current) return;

      ydocRef.current.transact(() => {
        // Clear current state
        yjsNodesRef.current!.delete(0, yjsNodesRef.current!.length);
        yjsConnectionsRef.current!.delete(0, yjsConnectionsRef.current!.length);

        // Insert restored state
        yjsNodesRef.current!.insert(0, snapshot.nodes || []);
        yjsConnectionsRef.current!.insert(0, snapshot.connections || []);
      });
    },
    []
  );

  return {
    nodes,
    connections,
    remoteUsers,
    isConnected,
    updateNodes,
    updateConnections,
    broadcastCursor,
    broadcastSelection,
    saveVersion,
    restoreVersion,
  };
}
