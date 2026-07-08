import React, { useEffect, useState } from 'react';
import { Save, RefreshCw, Plus, Trash2, Edit2, Eye, EyeOff, ChevronUp, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';

export function Settings() {
  const { users, setUsers } = useAuth();
  const { isSyncing, triggerSync } = useSync();
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncMessage, setSyncMessage] = useState('');
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // User Management State
  const [editingUser, setEditingUser] = useState<any>(null);
  const [newUser, setNewUser] = useState({ name: '', email: '', role: 'Sales', commission_roles: [] as string[] });
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [sortField, setSortField] = useState<'name' | 'email' | 'role'>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  
  const COMMISSION_ROLES = ['Sales', 'Sales Support', 'Solusi', 'PMO', 'IT Manager', 'IT SPV', 'IT Engineer'];
  
  const [configSaveMessage, setConfigSaveMessage] = useState('');
  const [userManageMessage, setUserManageMessage] = useState('');

  const handleSort = (field: 'name' | 'email' | 'role') => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedUsers = [...users].sort((a, b) => {
    const valA = (a[sortField] || '').toLowerCase();
    const valB = (b[sortField] || '').toLowerCase();
    if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        setSettings(data);
        setLoading(false);
      });
  }, []);

  const handleSave = async () => {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings })
    });
    const timestamp = new Date().toLocaleString();
    setConfigSaveMessage(`Configuration saved successfully at ${timestamp}`);
    setTimeout(() => setConfigSaveMessage(''), 5000);
  };

  const handleSync = async () => {
    setSyncMessage('Syncing data from Odoo... This may take a few seconds.');
    setIsConnected(null);
    try {
      const data = await triggerSync();
      if (data.success) {
        setSyncMessage(data.message);
        setIsConnected(data.connected);
        // Refresh settings to get the new last_sync_time
        const settingsRes = await fetch('/api/settings');
        const settingsData = await settingsRes.json();
        setSettings(settingsData);
      } else {
        setSyncMessage(data.message);
        setIsConnected(false);
      }
    } catch (err) {
      setSyncMessage('Sync failed due to network error.');
      setIsConnected(false);
    }
  };

  const handleChange = (key: string, value: string) => {
    setSettings(prev => {
      const existing = prev.find(s => s.key === key);
      if (existing) {
        return prev.map(s => s.key === key ? { ...s, value } : s);
      } else {
        return [...prev, { key, value }];
      }
    });
  };

  const getValue = (key: string) => settings.find(s => s.key === key)?.value || '';

  const refreshUsers = async () => {
    const res = await fetch('/api/users');
    const data = await res.json();
    setUsers(data);
  };

  const handleAddUser = async () => {
    if (!newUser.name || !newUser.email) return alert('Name and Email are required');
    await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newUser)
    });
    setNewUser({ name: '', email: '', role: 'Sales', commission_roles: [] });
    setIsAddingUser(false);
    refreshUsers();
    const timestamp = new Date().toLocaleString();
    setUserManageMessage(`User added successfully at ${timestamp}`);
    setTimeout(() => setUserManageMessage(''), 5000);
  };

  const handleUpdateUser = async () => {
    if (!editingUser.name || !editingUser.email) return alert('Name and Email are required');
    await fetch(`/api/users/${editingUser.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingUser)
    });
    setEditingUser(null);
    refreshUsers();
    const timestamp = new Date().toLocaleString();
    setUserManageMessage(`User updated successfully at ${timestamp}`);
    setTimeout(() => setUserManageMessage(''), 5000);
  };

  const handleDeleteUser = async (id: number) => {
    if (confirm('Are you sure you want to delete this user?')) {
      await fetch(`/api/users/${id}`, { method: 'DELETE' });
      refreshUsers();
      const timestamp = new Date().toLocaleString();
      setUserManageMessage(`User deleted successfully at ${timestamp}`);
      setTimeout(() => setUserManageMessage(''), 5000);
    }
  };

  if (loading) return <div>Loading settings...</div>;

  return (
    <div className="max-w-4xl space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Odoo API Configuration</h3>
          <p className="text-xs text-slate-500 mb-4">
            <strong className="text-emerald-600">Tip:</strong> To save these permanently across sessions, add <code>ODOO_URL</code>, <code>ODOO_DB</code>, <code>ODOO_USERNAME</code>, and <code>ODOO_PASSWORD</code> in the <strong>AI Studio Settings &gt; Secrets</strong> panel.
          </p>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Odoo URL</label>
              <input 
                type="text" 
                value={getValue('odoo_url')}
                onChange={e => handleChange('odoo_url', e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Database Name</label>
              <input 
                type="text" 
                value={getValue('odoo_db')}
                onChange={e => handleChange('odoo_db', e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Username / Email</label>
              <input 
                type="text" 
                value={getValue('odoo_username')}
                onChange={e => handleChange('odoo_username', e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password / API Key</label>
              <div className="relative">
                <input 
                  type={showPassword ? "text" : "password"} 
                  value={getValue('odoo_password')}
                  onChange={e => handleChange('odoo_password', e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            
            <div className="pt-4 border-t border-slate-200 mt-4">
              <h4 className="text-sm font-semibold text-slate-800 mb-3">Cloudflare Access (Optional)</h4>
              <p className="text-xs text-slate-500 mb-3">
                If your Odoo is behind Cloudflare Zero Trust, enter your Service Token credentials here. 
                <br/><strong className="text-emerald-600">Tip:</strong> To save these permanently across sessions, add <code>CF_CLIENT_ID</code> and <code>CF_CLIENT_SECRET</code> in the <strong>AI Studio Settings &gt; Secrets</strong> panel.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">CF-Access-Client-Id</label>
                  <input 
                    type="text" 
                    value={getValue('cf_client_id')}
                    onChange={e => handleChange('cf_client_id', e.target.value)}
                    placeholder="e.g. 1234567890.access"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">CF-Access-Client-Secret</label>
                  <input 
                    type="password" 
                    value={getValue('cf_client_secret')}
                    onChange={e => handleChange('cf_client_secret', e.target.value)}
                    placeholder="e.g. abcdef123456"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4">
              <button 
                onClick={handleSave}
                className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                <Save size={18} />
                <span>Save Configuration</span>
              </button>
              {configSaveMessage && (
                <p className="mt-3 text-sm text-emerald-600 font-medium">
                  {configSaveMessage}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Data Synchronization</h3>
          <div className="space-y-4">
            {getValue('last_sync_time') && (
              <p className="text-xs text-slate-500">
                Last synced: {new Date(getValue('last_sync_time')).toLocaleString()}
              </p>
            )}
            
            <div className="pt-2 pb-2 border-b border-slate-100">
              <label className="block text-sm font-medium text-slate-700 mb-1">Auto Sync Interval (Hours)</label>
              <input 
                type="number" 
                min="0"
                step="0.1"
                placeholder="e.g. 1"
                value={getValue('auto_sync_interval') || '1'}
                onChange={e => handleChange('auto_sync_interval', e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500 mt-1">Set to 0 to disable automatic background syncing.</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Sync Start Date</label>
                <input 
                  type="text" 
                  value={getValue('sync_start_date')}
                  onChange={e => handleChange('sync_start_date', e.target.value)}
                  placeholder="YYYY-MM-DD HH:MM:SS"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Sync End Date</label>
                <input 
                  type="text" 
                  value={getValue('sync_end_date')}
                  onChange={e => handleChange('sync_end_date', e.target.value)}
                  placeholder="YYYY-MM-DD HH:MM:SS"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-400 italic">
              Format: YYYY-MM-DD HH:MM:SS (e.g. 2023-12-31 23:59:59)
            </p>
            
            <div className="pt-4 flex flex-col gap-3">
              <button 
                onClick={handleSave}
                className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-lg font-medium transition-colors w-full justify-center"
              >
                <Save size={18} />
                <span>Save Sync Settings</span>
              </button>
              {configSaveMessage && (
                <p className="text-sm text-emerald-600 font-medium text-center">
                  {configSaveMessage}
                </p>
              )}
              
              <button 
                onClick={handleSync}
                disabled={isSyncing}
                className={`flex items-center space-x-2 px-6 py-2 rounded-lg font-medium transition-colors w-full justify-center ${
                  isSyncing ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <RefreshCw size={18} className={isSyncing ? 'animate-spin' : ''} />
                <span>{isSyncing ? 'Syncing...' : 'Force Sync Now'}</span>
              </button>
            </div>
            {syncMessage && (
              <div className={`mt-4 p-3 rounded-lg text-sm ${
                isConnected === true ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 
                isConnected === false ? 'bg-red-50 text-red-700 border border-red-200' :
                'bg-blue-50 text-blue-700 border border-blue-200'
              }`}>
                {syncMessage}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-4">
            <h3 className="text-lg font-semibold text-slate-800">User Management</h3>
            {userManageMessage && (
              <span className="text-sm text-emerald-600 font-medium bg-emerald-50 px-3 py-1 rounded-full">
                {userManageMessage}
              </span>
            )}
          </div>
          <button 
            onClick={() => setIsAddingUser(true)}
            className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <Plus size={16} />
            <span>Add User</span>
          </button>
        </div>

        {isAddingUser && (
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end mb-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
                <input 
                  type="text" 
                  value={newUser.name}
                  onChange={e => setNewUser({...newUser, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input 
                  type="email" 
                  value={newUser.email}
                  onChange={e => setNewUser({...newUser, email: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Main Role</label>
                <select 
                  value={newUser.role}
                  onChange={e => setNewUser({...newUser, role: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                >
                  <option value="Administrator">Administrator</option>
                  <option value="Finance">Finance</option>
                  <option value="Sales">Sales</option>
                  <option value="Solusi">Solusi</option>
                  <option value="IT">IT</option>
                  <option value="PMO">PMO</option>
                </select>
              </div>
              <div className="flex space-x-2">
                <button onClick={handleAddUser} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium w-full">Save</button>
                <button onClick={() => setIsAddingUser(false)} className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded-lg text-sm font-medium w-full">Cancel</button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">Commission Roles (Optional)</label>
              <div className="flex flex-wrap gap-3">
                {COMMISSION_ROLES.map(role => (
                  <label key={role} className="flex items-center space-x-1.5 text-sm text-slate-700 bg-white px-2 py-1 rounded border border-slate-200">
                    <input 
                      type="checkbox" 
                      checked={newUser.commission_roles.includes(role)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setNewUser({...newUser, commission_roles: [...newUser.commission_roles, role]});
                        } else {
                          setNewUser({...newUser, commission_roles: newUser.commission_roles.filter(r => r !== role)});
                        }
                      }}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{role}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th 
                  className="px-4 py-3 cursor-pointer hover:bg-slate-100 transition-colors"
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Name</span>
                    {sortField === 'name' && (sortDirection === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                  </div>
                </th>
                <th 
                  className="px-4 py-3 cursor-pointer hover:bg-slate-100 transition-colors"
                  onClick={() => handleSort('email')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Email</span>
                    {sortField === 'email' && (sortDirection === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                  </div>
                </th>
                <th 
                  className="px-4 py-3 cursor-pointer hover:bg-slate-100 transition-colors"
                  onClick={() => handleSort('role')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Main Role</span>
                    {sortField === 'role' && (sortDirection === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                  </div>
                </th>
                <th className="px-4 py-3">Commission Roles</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedUsers.map((u: any) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  {editingUser?.id === u.id ? (
                    <>
                      <td className="px-4 py-2">
                        <input 
                          type="text" 
                          value={editingUser.name}
                          onChange={e => setEditingUser({...editingUser, name: e.target.value})}
                          className="w-full px-2 py-1 border border-slate-300 rounded text-sm"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input 
                          type="email" 
                          value={editingUser.email}
                          onChange={e => setEditingUser({...editingUser, email: e.target.value})}
                          className="w-full px-2 py-1 border border-slate-300 rounded text-sm"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <select 
                          value={editingUser.role}
                          onChange={e => setEditingUser({...editingUser, role: e.target.value})}
                          className="w-full px-2 py-1 border border-slate-300 rounded text-sm bg-white"
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Finance">Finance</option>
                          <option value="Sales">Sales</option>
                          <option value="Solusi">Solusi</option>
                          <option value="IT">IT</option>
                          <option value="PMO">PMO</option>
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex flex-wrap gap-1">
                          {COMMISSION_ROLES.map(role => (
                            <label key={role} className="flex items-center space-x-1 text-[10px] text-slate-700 bg-white px-1 py-0.5 rounded border border-slate-200">
                              <input 
                                type="checkbox" 
                                checked={editingUser.commission_roles?.includes(role)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setEditingUser({...editingUser, commission_roles: [...(editingUser.commission_roles || []), role]});
                                  } else {
                                    setEditingUser({...editingUser, commission_roles: (editingUser.commission_roles || []).filter((r: string) => r !== role)});
                                  }
                                }}
                                className="rounded text-emerald-600 focus:ring-emerald-500 w-3 h-3"
                              />
                              <span>{role}</span>
                            </label>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2 text-right space-x-2">
                        <button onClick={handleUpdateUser} className="text-emerald-600 hover:text-emerald-800 font-medium">Save</button>
                        <button onClick={() => setEditingUser(null)} className="text-slate-500 hover:text-slate-700 font-medium">Cancel</button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 font-medium text-slate-800">{u.name}</td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded text-xs font-medium">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(() => {
                            try {
                              let roles = [];
                              const parsed = JSON.parse(u.commission_roles || '[]');
                              if (Array.isArray(parsed)) roles = parsed;
                              else if (typeof parsed === 'string') roles = [parsed];
                              
                              return roles.map((r: string) => (
                                <span key={r} className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-medium">
                                  {r}
                                </span>
                              ));
                            } catch (e) {
                              return null;
                            }
                          })()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-3">
                        <button onClick={() => {
                          let parsedRoles: string[] = [];
                          try {
                            const parsed = JSON.parse(u.commission_roles || '[]');
                            if (Array.isArray(parsed)) parsedRoles = parsed;
                            else if (typeof parsed === 'string') parsedRoles = [parsed];
                          } catch(e) {}
                          setEditingUser({...u, commission_roles: parsedRoles as any});
                        }} className="text-blue-600 hover:text-blue-800">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleDeleteUser(u.id)} className="text-red-600 hover:text-red-800">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
