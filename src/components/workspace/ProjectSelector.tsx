import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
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
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 0 });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeProject = projects.find(p => p.id === activeProjectId);

  // Function to calculate dropdown position
  const updatePosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 8,
        left: rect.left,
        width: Math.max(rect.width, 320) // Min width 320px
      });
    }
  };

  // Update position on resize/scroll when dropdown is open
  useEffect(() => {
    if (isOpen) {
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);

      return () => {
        window.removeEventListener('resize', updatePosition);
        window.removeEventListener('scroll', updatePosition, true);
      };
    }
  }, [isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isOpen &&
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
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
    <>
      {/* Project Selector Button - Floating Capsule */}
      <button
        ref={buttonRef}
        onClick={() => {
          if (!isOpen) {
            updatePosition(); // Calculate position before opening
          }
          setIsOpen(!isOpen);
        }}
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

      {/* Dropdown Menu - Portal */}
      {isOpen && createPortal(
        <div
          ref={menuRef}
          style={{
            top: dropdownPos.top,
            left: dropdownPos.left,
            width: dropdownPos.width,
            maxHeight: 'min(480px, calc(100vh - ' + (dropdownPos.top + 40) + 'px))'
          }}
          className={`fixed z-[9999] rounded-2xl border shadow-2xl flex flex-col overflow-hidden origin-top animate-in fade-in zoom-in-95 duration-100 ${isDark
            ? 'bg-slate-900/95 backdrop-blur-xl border-white/10 shadow-black/50'
            : 'bg-white/95 backdrop-blur-xl border-white/40 shadow-slate-200/50'
            }`}
        >
          <div className="p-2 flex flex-col min-h-0 h-full">
            <div className={`px-3 py-2 text-xs font-bold uppercase tracking-wider flex-shrink-0 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              Your Projects
            </div>

            {/* Scrollable Project List */}
            <div className="flex-1 overflow-y-auto min-h-0 space-y-1 pr-1 custom-scrollbar">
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
                    className={`group relative flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-100 cursor-pointer flex-shrink-0 ${isActive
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

            <div className={`h-px my-2 flex-shrink-0 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}></div>

            {/* Fixed Footer - Create New Project */}
            <button
              onClick={() => {
                onCreateProject();
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all border border-dashed group flex-shrink-0 ${isDark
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
        </div>,
        document.body
      )}
    </>
  );
};
