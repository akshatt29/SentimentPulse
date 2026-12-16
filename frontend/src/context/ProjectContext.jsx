import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { projectsApi } from '../api/endpoints';
import { useAuth } from './AuthContext';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => localStorage.getItem('sp_selected_project') || ''
  );
  const [loadingProjects, setLoadingProjects] = useState(false);

  const refreshProjects = useCallback(async () => {
    if (!isAuthenticated) {
      setProjects([]);
      return [];
    }
    setLoadingProjects(true);
    try {
      const res = await projectsApi.list({ limit: 50 });
      const list = res.data.data.projects || [];
      setProjects(list);
      setSelectedProjectId((prev) => {
        if (prev && list.some((p) => p._id === prev)) return prev;
        const firstId = list[0]?._id || '';
        if (firstId) localStorage.setItem('sp_selected_project', firstId);
        return firstId;
      });
      return list;
    } catch {
      return [];
    } finally {
      setLoadingProjects(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const selectProject = (id) => {
    setSelectedProjectId(id);
    if (id) {
      localStorage.setItem('sp_selected_project', id);
    } else {
      localStorage.removeItem('sp_selected_project');
    }
  };

  const selectedProject = projects.find((p) => p._id === selectedProjectId) || projects[0] || null;

  return (
    <ProjectContext.Provider
      value={{
        projects,
        selectedProject,
        selectedProjectId: selectedProject?._id || '',
        selectProject,
        refreshProjects,
        loadingProjects,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export const useProjects = () => useContext(ProjectContext);
