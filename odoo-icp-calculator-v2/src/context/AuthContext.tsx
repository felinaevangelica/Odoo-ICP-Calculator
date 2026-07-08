import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../lib/firebase';
import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';

export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  commission_roles?: string; // JSON string from DB
}

interface AuthContextType {
  user: User | null;
  users: User[];
  setUser: (user: User | null) => void;
  setUsers: (users: User[]) => void;
  refreshUsers: () => Promise<User[]>;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('currentUser');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshUsers = async () => {
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      setUsers(data);
      return data as User[];
    } catch (err) {
      console.error('Failed to fetch users', err);
      return [];
    }
  };

  const handleSetUser = (u: User | null) => {
    setUser(u);
    if (u) {
      localStorage.setItem('currentUser', JSON.stringify(u));
    } else {
      localStorage.removeItem('currentUser');
    }
  };

  const logout = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      console.error('Failed to sign out from Firebase', err);
    }
    handleSetUser(null);
  };

  useEffect(() => {
    let isMounted = true;
    
    refreshUsers().then(fetchedUsers => {
      if (!isMounted) return;

      // Subscribe to Firebase auth state changes to auto-link and persist SSO
      const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
        if (!isMounted) return;

        if (fbUser && fbUser.email) {
          const userEmail = fbUser.email.toLowerCase();
          const matched = fetchedUsers.find(u => u.email.toLowerCase() === userEmail);
          if (matched) {
            handleSetUser(matched);
          } else {
            console.warn(`Authenticated Google User (${fbUser.email}) is not registered in User Management.`);
          }
        } else {
          // If no Firebase session, check if we have a valid localStorage session matching registered users
          const savedSession = localStorage.getItem('currentUser');
          if (savedSession) {
            try {
              const parsed = JSON.parse(savedSession) as User;
              const matchesExist = fetchedUsers.some(u => u.email.toLowerCase() === parsed.email.toLowerCase());
              if (!matchesExist) {
                // If user is deleted or no longer registered, log out
                handleSetUser(null);
              }
            } catch {
              handleSetUser(null);
            }
          }
        }
        setLoading(false);
      });

      return () => {
        unsubscribe();
      };
    }).catch(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      users, 
      setUser: handleSetUser, 
      setUsers, 
      refreshUsers, 
      loading,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
