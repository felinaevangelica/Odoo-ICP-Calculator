import React, { createContext, useContext, useState, useEffect } from 'react';

interface SyncContextType {
  lastSyncTime: string | null;
  syncStatus: 'healthy' | 'failing';
  isAutoSyncEnabled: boolean;
  isSyncing: boolean;
  triggerSync: () => Promise<{ success: boolean; message: string; connected: boolean }>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'healthy' | 'failing'>('healthy');
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const triggerSync = async () => {
    if (isSyncing) return { success: false, message: 'Already syncing', connected: false };
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const data = await res.json();
      return data;
    } catch (err) {
      console.error('Sync failed:', err);
      return { success: false, message: 'Sync failed due to network error.', connected: false };
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const fetchLastSync = () => {
      fetch('/api/last-sync')
        .then(res => res.json())
        .then(data => {
          if (data.last_sync_time) {
            setLastSyncTime(new Date(data.last_sync_time).toLocaleString());
          }
          setSyncStatus(data.status || 'healthy');
          setIsAutoSyncEnabled(data.is_auto_sync_enabled || false);
        })
        .catch(() => {});
    };

    fetchLastSync();
    const interval = setInterval(fetchLastSync, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <SyncContext.Provider value={{ lastSyncTime, syncStatus, isAutoSyncEnabled, isSyncing, triggerSync }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const context = useContext(SyncContext);
  if (context === undefined) {
    throw new Error('useSync must be used within a SyncProvider');
  }
  return context;
}
