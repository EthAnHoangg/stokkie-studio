import React, { useState, useRef, useEffect } from 'react';
import type { Project } from '../../types';

interface ProjectSelectorProps {
  projects: Project[];
  activeProjectId: string | null;
  isDark: boolean;
  onCreateProject: () => void;
  onSwitchProject: (projectId: string) => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectSelector: React.FC<ProjectSelectorProps> = ({
  projects,
  activeProjectId,
  isDark,
  onCreateProject,
  onSwitchProject,
  onRenameProject,
  onDeleteProject
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeProject = projects.find(p => p.id === activeProjectId);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setEditingProjectId(null);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleStartRename = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingProjectId(project.id);
    setEditName(project.name);
  };

  const handleSaveRename = (projectId: string) => {
    if (editName.trim()) {
      onRenameProject(projectId, editName.trim());
    }
    setEditingProjectId(null);
  };

  const handleDelete = (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (projects.length === 1) {
      alert('Cannot delete the last project');
      return;
    }
    if (confirm('Delete this project? All images will be removed.')) {
      onDeleteProject(projectId);
      setIsOpen(false);
    }
  };

  const getProjectStats = (project: Project) => {
    const total = project.batch.length;
    const analyzed = project.batch.filter(img => img.status === 'complete').length;
    return { total, analyzed };
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Project Selector Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-150 border min-w-[200px] ${
          isOpen
            ? isDark
              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
              : 'bg-indigo-50 border-indigo-300 text-indigo-700'
            : isDark
              ? 'bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-700/50'
              : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
        }`}
      >
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
        <div className="flex-1 text-left">
          <div className="font-semibold text-sm truncate">
            {activeProject?.name || 'No Project'}
          </div>
          {activeProject && (
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {getProjectStats(activeProject).total} images
            </div>
          )}
        </div>
        <svg
          className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className={`absolute top-full left-0 right-0 md:right-auto mt-2 md:w-80 rounded-xl border shadow-xl z-[100] max-h-96 overflow-y-auto ${
          isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="p-2">
            {/* Project List */}
            <div className="mb-2">
              {projects.map(project => {
                const stats = getProjectStats(project);
                const isActive = project.id === activeProjectId;
                const isEditing = editingProjectId === project.id;

                return (
                  <div
                    key={project.id}
                    onClick={() => {
                      if (!isEditing) {
                        onSwitchProject(project.id);
                        setIsOpen(false);
                      }
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors cursor-pointer group ${
                      isActive
                        ? isDark
                          ? 'bg-blue-500/10 border border-blue-500/30'
                          : 'bg-blue-50 border border-blue-200'
                        : isDark
                          ? 'hover:bg-slate-800'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <svg className={`w-5 h-5 flex-shrink-0 ${isActive ? (isDark ? 'text-blue-400' : 'text-blue-600') : (isDark ? 'text-slate-500' : 'text-slate-400')}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(project.id);
                            if (e.key === 'Escape') setEditingProjectId(null);
                          }}
                          onBlur={() => handleSaveRename(project.id)}
                          onClick={(e) => e.stopPropagation()}
                          autoFocus
                          className={`w-full px-2 py-1 rounded text-sm ${
                            isDark
                              ? 'bg-slate-800 border-slate-600 text-slate-200'
                              : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      ) : (
                        <>
                          <div className={`font-medium text-sm truncate max-w-[180px] ${isActive ? (isDark ? 'text-indigo-300' : 'text-indigo-700') : (isDark ? 'text-slate-200' : 'text-slate-900')}`} title={project.name}>
                            {project.name}
                          </div>
                          <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                            {stats.total} images • {stats.analyzed} analyzed
                          </div>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => handleStartRename(project, e)}
                          className={`p-1.5 rounded hover:bg-slate-700/50 transition-colors ${isDark ? 'text-slate-400 hover:text-slate-300' : 'text-slate-500 hover:text-slate-700'}`}
                          title="Rename project"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                        <button
                          onClick={(e) => handleDelete(project.id, e)}
                          className={`p-1.5 rounded hover:bg-red-500/20 transition-colors ${isDark ? 'text-slate-400 hover:text-red-400' : 'text-slate-500 hover:text-red-600'}`}
                          title="Delete project"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* New Project Button */}
            <button
              onClick={() => {
                onCreateProject();
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors border-2 border-dashed ${
                isDark
                  ? 'border-slate-700 hover:border-blue-500/50 hover:bg-blue-500/5 text-slate-400 hover:text-blue-400'
                  : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50 text-slate-600 hover:text-blue-600'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="font-medium text-sm">New Project</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
