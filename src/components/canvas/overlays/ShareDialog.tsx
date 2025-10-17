import React, { useState, useEffect } from 'react';
import { projectService, type ProjectMember } from '../../../services/projectService';
import { useAuth } from '../../../contexts/AuthContext';

interface ShareDialogProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({ projectId, projectName, onClose }) => {
  const { user } = useAuth();
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('viewer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'owner' | 'editor' | 'viewer' | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    loadMembers();
    loadUserRole();
  }, [projectId]);

  const loadMembers = async () => {
    const { data } = await projectService.getProjectMembers(projectId);
    if (data) {
      setMembers(data);
    }
  };

  const loadUserRole = async () => {
    const { role } = await projectService.getUserRole(projectId);
    setUserRole(role);
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await projectService.shareProject(projectId, email, role);
    if (error) {
      setError(error.message);
    } else {
      setEmail('');
      loadMembers();
    }
    setLoading(false);
  };

  const handleRemoveMember = async (userId: string) => {
    if (confirm('Are you sure you want to remove this member?')) {
      const { error } = await projectService.removeProjectMember(projectId, userId);
      if (!error) {
        loadMembers();
      }
    }
  };

  const handleCopyLink = () => {
    const link = `${window.location.origin}/canvas?project=${projectId}`;
    navigator.clipboard.writeText(link);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const isOwner = userRole === 'owner';

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl border border-slate-700 max-h-[80vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-700">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-white">Share Project</h2>
              <p className="text-slate-400 mt-1">{projectName}</p>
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
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isOwner && (
            <div>
              <h3 className="text-lg font-semibold text-white mb-4">Invite People</h3>
              {error && (
                <div className="mb-4 p-3 bg-red-900/30 border border-red-500 rounded-lg text-red-300 text-sm">
                  {error}
                </div>
              )}
              <form onSubmit={handleShare} className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-slate-300 mb-2">
                    Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="colleague@example.com"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="role" className="block text-sm font-medium text-slate-300 mb-2">
                    Permission Level
                  </label>
                  <select
                    id="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="editor">Editor - Can edit and comment</option>
                    <option value="viewer">Viewer - Can only view and comment</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors duration-200"
                >
                  {loading ? 'Sending...' : 'Send Invite'}
                </button>
              </form>
            </div>
          )}

          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Share Link</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={`${window.location.origin}/canvas?project=${projectId}`}
                readOnly
                className="flex-1 px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-400 text-sm"
              />
              <button
                onClick={handleCopyLink}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                {copySuccess ? (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-white mb-4">
              People with access ({members.length})
            </h3>
            <div className="space-y-2">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-3 bg-slate-900 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                      {(member.user?.user_metadata?.name?.[0] || member.user?.email?.[0] || '?').toUpperCase()}
                    </div>
                    <div>
                      <div className="text-white font-medium">
                        {member.user?.user_metadata?.name || member.user?.email || 'Unknown'}
                      </div>
                      <div className="text-sm text-slate-400">{member.user?.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        member.role === 'owner'
                          ? 'bg-purple-900/30 text-purple-400'
                          : member.role === 'editor'
                          ? 'bg-blue-900/30 text-blue-400'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                    </span>
                    {isOwner && member.role !== 'owner' && member.user_id !== user?.id && (
                      <button
                        onClick={() => handleRemoveMember(member.user_id)}
                        className="text-slate-500 hover:text-red-400 transition-colors"
                        aria-label="Remove member"
                      >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

