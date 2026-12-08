import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Session } from './Session';
import { MultiLevelStorage } from './storage/MultiLevelStorage';
import { undoRedo } from './undoRedo';
import { importExportUsingFileAPI } from './importExport/importExport';
import { SimpleHierarchyView } from './SimpleHierarchyView';
import { Hierarchical_List } from './Hierarchical_List';
import { installWebMCPTools } from './webmcp';

export type AppView = 'start' | 'file' | 'editor' | 'sitplan' | 'print' | 'materials' | 'documentation' | 'contact' | 'privacy';

interface AppContextType {
  session: Session;
  appDocStorage: MultiLevelStorage<any>;
  undostruct: undoRedo;
  fileAPIobj: importExportUsingFileAPI;
  simpleHierarchyView: SimpleHierarchyView;
  structure: Hierarchical_List | null;
  setStructure: (structure: Hierarchical_List) => void;
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [session] = useState(() => new Session());
  const [appDocStorage] = useState(() => new MultiLevelStorage<any>("appDocStorage", {}));
  const [undostruct] = useState(() => new undoRedo(100));
  const [fileAPIobj] = useState(() => new importExportUsingFileAPI());
  const [simpleHierarchyView] = useState(() => new SimpleHierarchyView());
  const [structure, setStructure] = useState<Hierarchical_List | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('start');

  // Expose simpleHierarchyView to global for legacy code
  React.useEffect(() => {
    (window as any).simpleHierarchyView = simpleHierarchyView;
  }, [simpleHierarchyView]);

  React.useEffect(() => installWebMCPTools(), []);

  // Legacy code replaces the document object in a few import/reset paths.
  // Subscribe to those replacements once instead of polling every 100ms.
  React.useEffect(() => {
    if ((globalThis as any).structure && !structure) {
      setStructure((globalThis as any).structure);
    }
    const replaceStructure = (nextStructure: Hierarchical_List) => {
      (globalThis as any).structure = nextStructure;
      setStructure(nextStructure);
    };
    (globalThis as any).replaceStructure = replaceStructure;
    return () => {
      if ((globalThis as any).replaceStructure === replaceStructure) {
        delete (globalThis as any).replaceStructure;
      }
    };
  }, []);

  // Also sync structure to globalThis when it changes in React
  React.useEffect(() => {
    if (structure) {
      (globalThis as any).structure = structure;
    }
  }, [structure]);

  const value: AppContextType = {
    session,
    appDocStorage,
    undostruct,
    fileAPIobj,
    simpleHierarchyView,
    structure,
    setStructure,
    currentView,
    setCurrentView,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
