import React, { useState, useEffect } from 'react';
import { commentService, type NodeComment } from '../../../services/commentService';
import { useAuth } from '../../../contexts/AuthContext';

interface CommentsPanelProps {
  projectId: string;
  selectedNodeId?: string;
  onCommentClick?: (nodeId: string) => void;
  onClose: () => void;
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  projectId,
  selectedNodeId,
  onCommentClick,
  onClose,
}) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<NodeComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'resolved' | 'unresolved'>('all');
  const [newComment, setNewComment] = useState('');
  const [addingComment, setAddingComment] = useState(false);

  useEffect(() => {
    loadComments();

    // Subscribe to real-time updates
    const channel = commentService.subscribeToComments(projectId, (comment, eventType) => {
      if (eventType === 'INSERT') {
        setComments((prev) => [...prev, comment]);
      } else if (eventType === 'UPDATE') {
        setComments((prev) => prev.map((c) => (c.id === comment.id ? comment : c)));
      } else if (eventType === 'DELETE') {
        setComments((prev) => prev.filter((c) => c.id !== comment.id));
      }
    });

    return () => {
      commentService.unsubscribe(channel);
    };
  }, [projectId]);

  const loadComments = async () => {
    setLoading(true);
    const { data } = await commentService.getProjectComments(projectId);
    if (data) {
      setComments(data);
    }
    setLoading(false);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedNodeId) return;

    setAddingComment(true);
    const { data, error } = await commentService.addComment(projectId, selectedNodeId, newComment);
    if (!error && data) {
      setNewComment('');
    }
    setAddingComment(false);
  };

  const handleResolveToggle = async (commentId: string, resolved: boolean) => {
    if (resolved) {
      await commentService.unresolveComment(commentId);
    } else {
      await commentService.resolveComment(commentId);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (confirm('Are you sure you want to delete this comment?')) {
      await commentService.deleteComment(commentId);
    }
  };

  const filteredComments = comments.filter((comment) => {
    if (filter === 'resolved') return comment.resolved;
    if (filter === 'unresolved') return !comment.resolved;
    return true;
  });

  const groupedComments = filteredComments.reduce((acc, comment) => {
    if (!acc[comment.node_id]) {
      acc[comment.node_id] = [];
    }
    acc[comment.node_id].push(comment);
    return acc;
  }, {} as Record<string, NodeComment[]>);

  const unresolvedCount = comments.filter((c) => !c.resolved).length;

  return (
    <div className="fixed right-0 top-0 h-full w-96 bg-slate-900 border-l border-slate-700 shadow-2xl z-50 flex flex-col">
      <div className="p-4 border-b border-slate-700 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-white">Comments</h2>
          {unresolvedCount > 0 && (
            <p className="text-sm text-slate-400 mt-1">{unresolvedCount} unresolved</p>
          )}
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white transition-colors"
          aria-label="Close"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-4 border-b border-slate-700">
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
              filter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            All ({comments.length})
          </button>
          <button
            onClick={() => setFilter('unresolved')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
              filter === 'unresolved'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Unresolved ({unresolvedCount})
          </button>
          <button
            onClick={() => setFilter('resolved')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
              filter === 'resolved'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Resolved ({comments.length - unresolvedCount})
          </button>
        </div>
      </div>

      {selectedNodeId && (
        <div className="p-4 bg-slate-800 border-b border-slate-700">
          <form onSubmit={handleAddComment} className="space-y-2">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment to selected node..."
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={3}
            />
            <button
              type="submit"
              disabled={!newComment.trim() || addingComment}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
            >
              {addingComment ? 'Adding...' : 'Add Comment'}
            </button>
          </form>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="text-center text-slate-400 py-8">Loading comments...</div>
        ) : filteredComments.length === 0 ? (
          <div className="text-center text-slate-400 py-8">
            {filter === 'all' ? 'No comments yet' : `No ${filter} comments`}
          </div>
        ) : (
          Object.entries(groupedComments).map(([nodeId, nodeComments]) => (
            <div key={nodeId} className="bg-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <button
                  onClick={() => onCommentClick?.(nodeId)}
                  className="text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Node: {nodeId.substring(0, 8)}...
                </button>
                <span className="text-xs text-slate-500">{nodeComments.length} comments</span>
              </div>
              {nodeComments.map((comment) => (
                <div
                  key={comment.id}
                  className={`p-3 rounded-lg ${
                    comment.resolved ? 'bg-slate-900/50 opacity-60' : 'bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="font-medium text-white text-sm">
                        {comment.user?.user_metadata?.name || comment.user?.email || 'Unknown user'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {new Date(comment.created_at).toLocaleString()}
                      </div>
                    </div>
                    {comment.user_id === user?.id && (
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="text-slate-500 hover:text-red-400 transition-colors"
                        aria-label="Delete comment"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    )}
                  </div>
                  <p className="text-slate-300 text-sm mb-2">{comment.content}</p>
                  <button
                    onClick={() => handleResolveToggle(comment.id, comment.resolved)}
                    className={`text-xs font-medium px-2 py-1 rounded transition-colors ${
                      comment.resolved
                        ? 'text-green-400 hover:text-green-300'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {comment.resolved ? '✓ Resolved' : 'Mark as resolved'}
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
