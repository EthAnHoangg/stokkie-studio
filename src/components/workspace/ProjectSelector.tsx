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
      {/* Project Selector Button - Floating Capsule */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-3 px-5 py-2.5 rounded-full transition-all duration-150 border min-w-[200px] shadow-lg hover:shadow-xl group ${isOpen
          ? isDark
            ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 shadow-indigo-500/20'
            : 'bg-white border-indigo-300 text-indigo-700 shadow-indigo-500/10'
          : isDark
            ? 'bg-slate-900/60 border-white/10 text-slate-300 hover:bg-slate-800/60 hover:border-white/20'
            : 'bg-white/80 border-white/40 text-slate-700 hover:bg-white hover:border-white/60'
          }`}
      >
        <div className={`p-1.5 rounded-full transition-colors ${isOpen
          ? isDark ? 'bg-indigo-500/20' : 'bg-indigo-100'
          : isDark ? 'bg-white/5 group-hover:bg-white/10' : 'bg-slate-100 group-hover:bg-slate-200'
          }`}>
          <svg className={`w-4 h-4 ${isOpen ? (isDark ? 'text-indigo-400' : 'text-indigo-600') : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        </div>

        <div className="flex-1 text-left min-w-0">
          <div className="font-bold text-sm truncate">
            {activeProject?.name || 'No Project'}
          </div>
          {activeProject && (
            <div className={`text-[10px] uppercase tracking-wider font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {getProjectStats(activeProject).total} images
            </div>
          )}
        </div>

        <svg
          className={`w-4 h-4 transition-transform duration-150 opacity-50 group-hover:opacity-100 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu - Glass Pane */}
      {isOpen && (
        <div className={`absolute top-full left-0 right-0 md:right-auto mt-3 md:w-80 rounded-2xl border shadow-2xl z-[100] max-h-96 overflow-y-auto origin-top ${isDark
          ? 'bg-slate-900/90 backdrop-blur-xl border-white/10 shadow-black/50'
          : 'bg-white/90 backdrop-blur-xl border-white/40 shadow-slate-200/50'
          }`}>
          <div className="p-2 space-y-1">
            <div className={`px-3 py-2 text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              Your Projects
            </div>

            {/* Project List */}
            <div className="space-y-1">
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
                    className={`group relative flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-100 cursor-pointer ${isActive
                      ? isDark
                        ? 'bg-indigo-500/20 text-indigo-300'
                        : 'bg-indigo-50 text-indigo-700'
                      : isDark
                        ? 'hover:bg-white/5 text-slate-300 hover:text-white'
                        : 'hover:bg-slate-50 text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {/* Active Indicator Bar */}
                    {isActive && (
                      <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-indigo-500"></div>
                    )}

                    <div className={`p-2 rounded-lg ${isActive
                      ? isDark ? 'bg-indigo-500/20' : 'bg-indigo-100'
                      : isDark ? 'bg-slate-800' : 'bg-slate-100'
                      }`}>
                      <svg className={`w-4 h-4 ${isActive ? (isDark ? 'text-indigo-400' : 'text-indigo-600') : (isDark ? 'text-slate-500' : 'text-slate-400')}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                      </svg>
                    </div>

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
                          className={`w-full px-2 py-1 rounded text-sm outline-none ring-2 ring-indigo-500 ${isDark
                            ? 'bg-slate-800 text-slate-200'
                            : 'bg-white text-slate-900'
                            }`}
                        />
                      ) : (
                        <>
                          <div className="font-bold text-sm truncate max-w-[160px]" title={project.name}>
                            {project.name}
                          </div>
                          <div className={`text-xs flex items-center gap-2 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                            <span>{stats.total} images</span>
                            <span className="w-1 h-1 rounded-full bg-slate-600"></span>
                            <span>{stats.analyzed} analyzed</span>
                          </div>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => handleStartRename(project, e)}
                          className={`p-1.5 rounded-lg transition-colors ${isDark ? 'hover:bg-white/10 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-400 hover:text-slate-700'}`}
                          title="Rename project"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                        <button
                          onClick={(e) => handleDelete(project.id, e)}
                          className={`p-1.5 rounded-lg transition-colors ${isDark ? 'hover:bg-red-500/20 text-slate-400 hover:text-red-400' : 'hover:bg-red-50 text-slate-400 hover:text-red-600'}`}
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

            <div className={`h-px my-2 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}></div>

            {/* New Project Button */}
            <button
              onClick={() => {
                onCreateProject();
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all border border-dashed group ${isDark
                ? 'border-slate-700 hover:border-indigo-500/50 hover:bg-indigo-500/10 text-slate-400 hover:text-indigo-400'
                : 'border-slate-300 hover:border-indigo-400 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600'
                }`}
            >
              <div className={`p-1.5 rounded-lg transition-colors ${isDark ? 'bg-slate-800 group-hover:bg-indigo-500/20' : 'bg-slate-100 group-hover:bg-indigo-100'
                }`}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-bold text-sm">Create New Project</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
