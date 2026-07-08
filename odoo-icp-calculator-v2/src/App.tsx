import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SyncProvider, useSync } from './context/SyncContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Settings } from './pages/Settings';
import { Target } from './pages/Target';
import { DatabaseViewer } from './pages/DatabaseViewer';
import { Simulation } from './pages/Simulation';
import { RangkumanICP } from './pages/RangkumanICP';
import { Login } from './pages/Login';

function AppContent() {
  const { user } = useAuth();
  const { triggerSync } = useSync();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [hasSynced, setHasSynced] = useState(false);

  useEffect(() => {
    if (user && !hasSynced) {
      setHasSynced(true);
      // Automatically trigger a sync when the user logs in
      triggerSync();
    } else if (!user && hasSynced) {
      setHasSynced(false);
    }
  }, [user, hasSynced, triggerSync]);

  if (!user) {
    return <Login />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'simulation':
        return <Simulation />;
      case 'rangkuman':
        return <RangkumanICP />;
      case 'settings':
        return <Settings />;
      case 'target_sales':
        return <Target type="sales" />;
      case 'target_solusi':
        return <Target type="solusi" />;
      case 'database':
        return <DatabaseViewer />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SyncProvider>
        <AppContent />
      </SyncProvider>
    </AuthProvider>
  );
}
