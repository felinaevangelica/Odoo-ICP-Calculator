import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import { LayoutDashboard, Database, Settings, Target, Users, RefreshCw, Menu, ChevronLeft, Clock, AlertTriangle, Calculator, BookOpen, LogOut } from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Layout({ children, activeTab, setActiveTab }: LayoutProps) {
  const { user, users, setUser, logout } = useAuth();
  const { lastSyncTime, syncStatus, isAutoSyncEnabled } = useSync();
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [currentTime, setCurrentTime] = useState<string>(new Date().toLocaleString());

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date().toLocaleString());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!user) return <div>Loading...</div>;

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage('Syncing...');
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSyncMessage('Sync successful!');
        // Reload the page to reflect new data
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        setSyncMessage('Sync failed');
        setTimeout(() => setSyncMessage(''), 3000);
      }
    } catch (err) {
      setSyncMessage('Network error');
      setTimeout(() => setSyncMessage(''), 3000);
    }
    setSyncing(false);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Administrator', 'Finance', 'Sales', 'Solusi', 'IT', 'PMO'] },
    { id: 'simulation', label: 'Simulasi ICP', icon: Calculator, roles: ['Administrator', 'Finance', 'Sales', 'Solusi', 'IT', 'PMO'] },
    { id: 'rangkuman', label: 'Rangkuman ICP', icon: BookOpen, roles: ['Administrator', 'Finance', 'Sales', 'Solusi', 'IT', 'PMO'] },
    { id: 'database', label: 'Database', icon: Database, roles: ['Administrator', 'Finance'] },
    { id: 'target_sales', label: 'Target Sales', icon: Target, roles: ['Administrator', 'Finance', 'Sales'] },
    { id: 'target_solusi', label: 'Target Solusi', icon: Target, roles: ['Administrator', 'Finance', 'Solusi'] },
    { id: 'settings', label: 'Settings API', icon: Settings, roles: ['Administrator'] },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} bg-slate-900 text-white flex flex-col transition-all duration-300 relative`}>
        <div className={`p-6 flex items-center ${isSidebarOpen ? 'justify-between' : 'justify-center'}`}>
          {isSidebarOpen && <h1 className="text-xl font-bold tracking-tight truncate">Odoo ICP Calc</h1>}
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
            className="p-1.5 hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            title={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isSidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <nav className="flex-1 px-4 space-y-2 mt-2">
          {navItems.filter(item => item.roles.includes(user.role)).map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center ${isSidebarOpen ? 'space-x-3 px-4' : 'justify-center px-0'} py-3 rounded-xl transition-colors ${
                  activeTab === item.id ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
                title={!isSidebarOpen ? item.label : undefined}
              >
                <Icon size={20} className="shrink-0" />
                {isSidebarOpen && <span className="font-medium truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-800">
          <div className={`flex items-center ${isSidebarOpen ? 'space-x-3' : 'justify-center'} mb-3`}>
            <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center shrink-0" title={!isSidebarOpen ? `${user.name} (${user.role})` : undefined}>
              <Users size={16} />
            </div>
            {isSidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.name}</p>
                <p className="text-xs text-slate-400 truncate">{user.role}</p>
              </div>
            )}
          </div>
          {isSidebarOpen && (user.email.toLowerCase() === 'administration' || user.role === 'Administrator') && (
            <select
              value={user.id}
              onChange={(e) => {
                const selected = users.find(u => u.id === parseInt(e.target.value));
                if (selected) setUser(selected);
              }}
              className="w-full bg-slate-800 border border-slate-700 text-sm rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 mb-3"
            >
              {users.map(u => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          )}
          <button
            onClick={logout}
            className={`w-full flex items-center ${isSidebarOpen ? 'space-x-3 px-4' : 'justify-center px-0'} py-2 rounded-lg transition-colors text-rose-400 hover:bg-slate-800 hover:text-rose-300`}
            title={!isSidebarOpen ? "Log Out" : undefined}
          >
            <LogOut size={18} className="shrink-0" />
            {isSidebarOpen && <span className="text-sm font-medium">Log Out</span>}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center">
          <h2 className="text-2xl font-semibold text-slate-800 capitalize">
            {activeTab.replace('_', ' ')}
          </h2>
          <div className="flex items-center space-x-4">
            {isAutoSyncEnabled && syncStatus === 'healthy' ? (
              <div className="flex items-center space-x-1.5 text-xs text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200" title="Auto-sync is active and healthy">
                <Clock size={14} className="animate-pulse" />
                <span>Live Update: {currentTime}</span>
              </div>
            ) : lastSyncTime ? (
              <div className={`flex items-center space-x-1.5 text-xs px-3 py-1.5 rounded-full border ${syncStatus === 'failing' ? 'text-red-600 bg-red-50 border-red-200' : 'text-slate-500 bg-slate-100 border-slate-200'}`} title={syncStatus === 'failing' ? "Auto-sync is failing. Showing last successful sync time." : "Last successful data sync from Odoo"}>
                {syncStatus === 'failing' ? <AlertTriangle size={14} /> : <Clock size={14} />}
                <span>Last Updated: {lastSyncTime}</span>
              </div>
            ) : null}
            {syncMessage && (
              <span className={`text-sm font-medium ${syncMessage.includes('failed') || syncMessage.includes('error') ? 'text-red-600' : 'text-emerald-600'}`}>
                {syncMessage}
              </span>
            )}
            <button
              onClick={handleSync}
              disabled={syncing}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                syncing ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              title="Refresh Data from Odoo"
            >
              <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
              <span>Refresh Data</span>
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
