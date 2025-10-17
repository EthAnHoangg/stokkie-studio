# Collaboration Features Integration Guide

## Overview

This guide explains how to integrate the collaboration features into your CreativeCanvas component. The collaboration system includes:

- **Real-time Collaboration** with Yjs CRDT
- **User Authentication** via Supabase
- **Version History** with snapshot/rollback
- **Comments System** on nodes
- **Project Sharing** with role-based permissions
- **Presence Awareness** (cursors, selections)

## Setup Steps

### 1. Configure Environment Variables

Create a `.env` file in the project root with your Supabase credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
VITE_ENABLE_COLLABORATION=true
```

### 2. Run Database Migration

1. Go to your Supabase project: https://app.supabase.com/project/_/sql
2. Copy the contents of `supabase-migration.sql`
3. Paste and run it in the SQL Editor

This will create:
- `projects` table
- `project_members` table
- `project_versions` table
- `node_comments` table
- Row Level Security (RLS) policies
- Indexes for performance

### 3. Integration into CreativeCanvas

Here's how to integrate collaboration into your `CreativeCanvas.tsx`:

#### Import Required Hooks and Components

```typescript
import { useAuth } from '../../contexts/AuthContext';
import { useCollaborativeCanvas } from './hooks/useCollaborativeCanvas';
import { AuthModal } from '../auth/AuthModal';
import { CommentsPanel } from './overlays/CommentsPanel';
import { VersionHistoryPanel } from './overlays/VersionHistoryPanel';
import { ShareDialog } from './overlays/ShareDialog';
import { PresenceOverlay } from './overlays/PresenceOverlay';
import { commentService } from '../../services/commentService';
import { projectService } from '../../services/projectService';
```

#### Add State for Collaboration UI

```typescript
const [showAuthModal, setShowAuthModal] = useState(false);
const [showCommentsPanel, setShowCommentsPanel] = useState(false);
const [showVersionHistory, setShowVersionHistory] = useState(false);
const [showShareDialog, setShowShareDialog] = useState(false);
const [projectId, setProjectId] = useState<string | null>(null);
const [projectName, setProjectName] = useState('Untitled Project');
const [unresolvedCommentCount, setUnresolvedCommentCount] = useState(0);
```

#### Get Auth State

```typescript
const { user, session } = useAuth();
const isAuthenticated = !!user;
const isCollaborationEnabled = import.meta.env.VITE_ENABLE_COLLABORATION === 'true';
```

#### Initialize Collaborative Canvas

```typescript
const {
  nodes: collaborativeNodes,
  connections: collaborativeConnections,
  remoteUsers,
  isConnected,
  updateNodes,
  updateConnections,
  broadcastCursor,
  broadcastSelection,
  saveVersion,
  restoreVersion,
} = useCollaborativeCanvas(
  projectId,
  user?.id || null,
  user?.user_metadata?.name || user?.email || null,
  isCollaborationEnabled && isAuthenticated
);
```

#### Sync Local State with Collaborative State

```typescript
// Use collaborative state when connected, otherwise use local state
const activeNodes = isConnected ? collaborativeNodes : nodes;
const activeConnections = isConnected ? collaborativeConnections : connections;

useEffect(() => {
  if (isConnected) {
    setNodes(collaborativeNodes);
  }
}, [collaborativeNodes, isConnected]);

useEffect(() => {
  if (isConnected) {
    setConnections(collaborativeConnections);
  }
}, [collaborativeConnections, isConnected]);
```

#### Update Node/Connection Handlers

```typescript
// When updating nodes in collaborative mode
const handleNodeMove = (nodeId: string, x: number, y: number) => {
  if (isConnected) {
    updateNodes((prevNodes) =>
      prevNodes.map((node) =>
        node.id === nodeId ? { ...node, x, y } : node
      )
    );
  } else {
    setNodes((prevNodes) =>
      prevNodes.map((node) =>
        node.id === nodeId ? { ...node, x, y } : node
      )
    );
  }
};
```

#### Add Cursor Broadcasting

```typescript
const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
  if (isConnected && activeTool === 'select') {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left - viewport.x) / viewport.zoom;
    const y = (e.clientY - rect.top - viewport.y) / viewport.zoom;
    broadcastCursor(x, y);
  }
  // ... rest of your mouse move logic
};
```

#### Add Selection Broadcasting

```typescript
useEffect(() => {
  if (isConnected) {
    const selectedNodeIds = activeNodes
      .filter((node) => node.selected)
      .map((node) => node.id);
    broadcastSelection(selectedNodeIds);
  }
}, [activeNodes, isConnected]);
```

#### Handle Comments

```typescript
const handleAddComment = async (nodeId: string) => {
  if (!isAuthenticated) {
    setShowAuthModal(true);
    return;
  }
  
  const content = prompt('Enter your comment:');
  if (content && projectId) {
    await commentService.addComment(projectId, nodeId, content);
  }
};

// Load comment counts
useEffect(() => {
  if (projectId && isAuthenticated) {
    const loadComments = async () => {
      const { data } = await commentService.getProjectComments(projectId);
      if (data) {
        const unresolved = data.filter((c) => !c.resolved).length;
        setUnresolvedCommentCount(unresolved);
      }
    };
    loadComments();
  }
}, [projectId, isAuthenticated]);
```

#### Handle Version Saving

```typescript
const handleSaveVersion = async () => {
  if (!isAuthenticated) {
    setShowAuthModal(true);
    return;
  }
  
  if (!projectId) {
    // Create new project first
    const { data } = await projectService.createProject(projectName, {
      nodes: activeNodes,
      connections: activeConnections,
    });
    if (data) {
      setProjectId(data.id);
    }
    return;
  }
  
  const label = prompt('Enter version label (optional):') || undefined;
  await saveVersion(label);
  alert('Version saved successfully!');
};

// Auto-save keyboard shortcut
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') {
      e.preventDefault();
      handleSaveVersion();
    }
  };
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [isAuthenticated, projectId, activeNodes, activeConnections]);
```

#### Handle Version Restore

```typescript
const handleRestoreVersion = (snapshot: any) => {
  restoreVersion(snapshot);
  setShowVersionHistory(false);
};
```

#### Handle Project Sharing

```typescript
const handleShare = () => {
  if (!isAuthenticated) {
    setShowAuthModal(true);
    return;
  }
  setShowShareDialog(true);
};
```

#### Update Toolbars Props

```typescript
<Toolbars
  // ... existing props
  isCollaborationEnabled={isCollaborationEnabled}
  isAuthenticated={isAuthenticated}
  onShare={handleShare}
  onToggleComments={() => setShowCommentsPanel(!showCommentsPanel)}
  onToggleVersionHistory={() => setShowVersionHistory(!showVersionHistory)}
  onSaveVersion={handleSaveVersion}
  unresolvedCommentCount={unresolvedCommentCount}
  connectedUserCount={remoteUsers.length}
  remoteUsers={remoteUsers}
/>
```

#### Update ContextMenu Props

```typescript
<ContextMenu
  // ... existing props
  isAuthenticated={isAuthenticated}
  onAddComment={handleAddComment}
/>
```

#### Render Collaboration UI Components

```typescript
return (
  <div className="relative w-full h-full">
    {/* ... existing canvas SVG */}
    
    {/* Presence Overlay for Remote Cursors */}
    {isConnected && (
      <PresenceOverlay
        remoteUsers={remoteUsers}
        viewportTransform={viewport}
      />
    )}
    
    {/* Auth Modal */}
    <AuthModal
      isOpen={showAuthModal}
      onClose={() => setShowAuthModal(false)}
    />
    
    {/* Comments Panel */}
    {showCommentsPanel && projectId && (
      <CommentsPanel
        projectId={projectId}
        selectedNodeId={activeNodes.find((n) => n.selected)?.id}
        onCommentClick={(nodeId) => {
          // Highlight and focus on the node
          setNodes((prev) =>
            prev.map((n) => ({ ...n, selected: n.id === nodeId }))
          );
        }}
        onClose={() => setShowCommentsPanel(false)}
      />
    )}
    
    {/* Version History Panel */}
    {showVersionHistory && projectId && (
      <VersionHistoryPanel
        projectId={projectId}
        onRestore={handleRestoreVersion}
        onClose={() => setShowVersionHistory(false)}
      />
    )}
    
    {/* Share Dialog */}
    {showShareDialog && projectId && (
      <ShareDialog
        projectId={projectId}
        projectName={projectName}
        onClose={() => setShowShareDialog(false)}
      />
    )}
  </div>
);
```

## Usage Workflow

### For Users

1. **Create/Save Project**: 
   - Work on canvas locally
   - Press Ctrl/Cmd+S or click "Save Version" button
   - Project is saved to Supabase with version history

2. **Share Project**:
   - Click "Share" button in top-right toolbar
   - Enter collaborator email and assign role (Editor/Viewer)
   - Share link or send invite

3. **Real-time Collaboration**:
   - Multiple users can edit same project simultaneously
   - See live cursors and selections of other users
   - Changes sync automatically via Yjs CRDT

4. **Add Comments**:
   - Right-click on any node
   - Select "Add Comment"
   - Comment appears in Comments panel

5. **Version History**:
   - Click "Version History" button
   - Browse saved versions
   - Click "Restore" to rollback to previous version

### For Developers

#### Testing Locally

1. Start dev server: `npm run dev`
2. Open in multiple browser tabs/windows
3. Sign in with different accounts
4. Create/open same project in both tabs
5. Verify real-time sync works

#### Production Deployment

1. Set environment variables in hosting platform (Vercel/Netlify)
2. Deploy Supabase project
3. Update RLS policies if needed
4. Enable feature flag: `VITE_ENABLE_COLLABORATION=true`

## Features Summary

| Feature | Status | Description |
|---------|--------|-------------|
| Authentication | ✅ | Email/password + OAuth (Google, GitHub) |
| Projects | ✅ | Create, read, update, delete projects |
| Version History | ✅ | Save snapshots, restore to previous versions |
| Comments | ✅ | Add/resolve comments on nodes |
| Sharing | ✅ | Share projects with role-based access |
| Real-time Sync | ✅ | Yjs CRDT for conflict-free collaboration |
| Presence | ✅ | Live cursors and selections |
| Offline Support | ⏳ | Coming soon: queue changes when offline |

## Troubleshooting

### Collaboration not working
- Check `.env` has correct Supabase credentials
- Verify migration SQL ran successfully
- Check browser console for errors
- Ensure `VITE_ENABLE_COLLABORATION=true`

### Changes not syncing
- Check network tab for WebSocket connection
- Verify user is authenticated
- Check Supabase Realtime is enabled
- Try refreshing the page

### RLS Policy Errors
- Verify user is authenticated
- Check user has correct role (owner/editor/viewer)
- Review Supabase logs for specific policy violations

## Architecture

```
┌─────────────────┐
│  Browser Tab 1  │
│   (User A)      │
└────────┬────────┘
         │
         ├── Yjs Doc (local)
         │
         ├── Supabase Realtime (broadcast)
         │       │
         │       ├── Yjs updates
         │       ├── Cursor positions
         │       └── Selections
         │
         └── Supabase DB
                 ├── projects
                 ├── project_versions
                 ├── node_comments
                 └── project_members
                 
┌─────────────────┐
│  Browser Tab 2  │
│   (User B)      │
└────────┬────────┘
         │
         └── [Same structure as above]
```

## Next Steps

1. Customize UI/UX to match your design system
2. Add activity feed (optional)
3. Implement invite-by-email flow
4. Add keyboard shortcuts (Cmd+K for share, etc.)
5. Add export/import functionality
6. Implement offline queue for unreliable connections

## Support

For issues or questions:
- Check the implementation guide: `docs/implementation-guide.md`
- Review Supabase docs: https://supabase.com/docs
- Check Yjs docs: https://docs.yjs.dev/

---

**Happy Collaborating! 🎨**

