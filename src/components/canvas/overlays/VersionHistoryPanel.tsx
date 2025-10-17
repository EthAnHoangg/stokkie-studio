import React, { useState, useEffect } from 'react';
import { versionService, type ProjectVersion } from '../../../services/versionService';

interface VersionHistoryPanelProps {
  projectId: string;
  onRestore: (snapshot: any) => void;
  onClose: () => void;
}

export const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({
  projectId,
  onRestore,
  onClose,
}) => {
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVersion, setSelectedVersion] = useState<ProjectVersion | null>(null);

  useEffect(() => {
    loadVersions();
  }, [projectId]);

  const loadVersions = async () => {
    setLoading(true);
    const { data } = await versionService.getVersions(projectId);
    if (data) {
      setVersions(data);
    }
    setLoading(false);
  };

  const handleRestore = (version: ProjectVersion) => {
    if (
      confirm(
        `Are you sure you want to restore to version ${version.version_number}? This will save your current state as a new version before restoring.`
      )
    ) {
      onRestore(version.snapshot);
      onClose();
    }
  };

  return (
    <div className="fixed right-0 top-0 h-full w-96 bg-slate-900 border-l border-slate-700 shadow-2xl z-50 flex flex-col">
      <div className="p-4 border-b border-slate-700 flex justify-between items-center">
        <h2 className="text-xl font-bold text-white">Version History</h2>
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

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="text-center text-slate-400 py-8">Loading versions...</div>
        ) : versions.length === 0 ? (
          <div className="text-center text-slate-400 py-8">No saved versions yet</div>
        ) : (
          versions.map((version) => (
            <div
              key={version.id}
              className={`bg-slate-800 rounded-lg p-4 border-2 transition-all cursor-pointer hover:border-blue-500 ${
                selectedVersion?.id === version.id ? 'border-blue-500' : 'border-transparent'
              }`}
              onClick={() => setSelectedVersion(version)}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-white font-bold">v{version.version_number}</span>
                    {version.version_number === versions[0].version_number && (
                      <span className="px-2 py-0.5 bg-green-600 text-white text-xs rounded-full">
                        Latest
                      </span>
                    )}
                  </div>
                  {version.label && (
                    <p className="text-slate-300 font-medium text-sm mb-1">{version.label}</p>
                  )}
                  <div className="text-xs text-slate-400">
                    {new Date(version.created_at).toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    by {version.user?.user_metadata?.name || version.user?.email || 'Unknown'}
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-700">
                <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                  <div className="bg-slate-900 p-2 rounded">
                    <div className="text-slate-400">Nodes</div>
                    <div className="text-white font-medium">
                      {version.snapshot?.nodes?.length || 0}
                    </div>
                  </div>
                  <div className="bg-slate-900 p-2 rounded">
                    <div className="text-slate-400">Connections</div>
                    <div className="text-white font-medium">
                      {version.snapshot?.connections?.length || 0}
                    </div>
                  </div>
                </div>

                {selectedVersion?.id === version.id &&
                  version.version_number !== versions[0].version_number && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRestore(version);
                      }}
                      className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
                    >
                      Restore This Version
                    </button>
                  )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-slate-700 bg-slate-800">
        <p className="text-xs text-slate-400 text-center">
          Versions are saved automatically. Click a version to see details and restore.
        </p>
      </div>
    </div>
  );
};

