import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogIn } from 'lucide-react';
import { auth } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';

export function Login() {
  const { users, setUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSSO = async () => {
    if (isLoading) return;
    setError(null);
    setIsLoading(true);
    
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    
    try {
      const result = await signInWithPopup(auth, provider);
      const googleUser = result.user;
      
      if (googleUser && googleUser.email) {
        const emailToMatch = googleUser.email.toLowerCase();
        const matched = users.find(u => u.email.toLowerCase() === emailToMatch);
        
        if (matched) {
          setUser(matched);
        } else {
          // Sign out from firebase directly so they can choose another account
          await auth.signOut();
          setError(`Akun tidak terdaftar: "${googleUser.email}"`);
        }
      } else {
        setError('No email address returned from Google account.');
      }
    } catch (err: any) {
      console.error('SSO Login Failed:', err);
      // Set loading to false as authentication thread yielded or failed
      setIsLoading(false);
      
      if (err.code === 'auth/popup-blocked') {
        setError('POPUP_BLOCKED: The Google SSO popup was blocked by your browser settings or iframe security sandbox.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing auth.');
      } else if (err.code === 'auth/cancelled-popup-request') {
        setError('Multiple sign-in requests were detected. Please try again.');
      } else {
        setError(err.message || 'An error occurred during Google sign-in.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg">
            <LogIn className="text-white" size={24} />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900 leading-9">
          Odoo ICP Calculator
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Sign in to access your commission dashboard
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-slate-200">
          {error && (
            error.startsWith('POPUP_BLOCKED') ? (
              <div id="popup-blocked-guide" className="mb-6 p-5 bg-amber-50 border border-amber-200 rounded-xl shadow-sm text-sm text-amber-950 leading-relaxed">
                <h4 className="font-bold text-amber-900 text-base mb-2 flex items-center">
                  ⚠️ Google SSO Popup Blocked
                </h4>
                <p className="mb-3 text-slate-700">
                  Your browser blocked the Google authentication window. Because this application is running inside a sandboxed <strong>AI Studio preview iframe</strong>, popups are restricted by default in some browsers.
                </p>
                <div className="space-y-2.5 bg-white/70 p-4 rounded-lg border border-amber-100">
                  <p className="flex items-start text-xs sm:text-sm">
                    <span className="flex items-center justify-center bg-amber-600 text-white font-bold rounded-full text-xs w-5 h-5 min-w-[20px] mr-2.5 mt-0.5">1</span>
                    <span>Click the <strong>"Open in New Tab"</strong> icon <span className="text-slate-500 font-mono text-xs">(右上 - top right)</span> in the navigation/status header to launch the app standalone.</span>
                  </p>
                  <p className="flex items-start text-xs sm:text-sm">
                    <span className="flex items-center justify-center bg-amber-600 text-white font-bold rounded-full text-xs w-5 h-5 min-w-[20px] mr-2.5 mt-0.5">2</span>
                    <span>Alternatively, click the blocked-popup overlay icon in your browser's address bar to <strong>"Always allow popups"</strong> for this development sandbox.</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded text-sm text-red-700 leading-relaxed break-words shadow-inner">
                {error}
              </div>
            )
          )}

          {/* Primary SSO Login */}
          <div className="space-y-4">
            <button
              onClick={handleGoogleSSO}
              disabled={isLoading}
              className="w-full flex items-center justify-center h-11 px-4 border border-slate-300 rounded-lg shadow-sm bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-md"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-slate-300 border-t-emerald-600 rounded-full animate-spin"></div>
                  <span>Signing in with Google...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center space-x-2.5">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" width="24" height="24">
                    <g transform="matrix(1, 0, 0, 1, 0, 0)">
                      <path d="M21.35,11.1H12v2.7h5.38c-0.24,1.28 -0.96,2.37 -2.04,3.1v2.57h3.3c1.93,-1.78 3.04,-4.4 3.04,-7.47c0,-0.3 -0.03,-0.6 -0.1,-0.9z" fill="#4285F4" />
                      <path d="M12,20.6c2.43,0 4.47,-0.8 5.96,-2.19l-3.3,-2.57c-0.9,0.6 -2.07,0.97 -3.3,0.97c-2.34,0 -4.33,-1.58 -5.04,-3.71H2.88v2.66c1.47,2.92 4.5,4.84 8.04,4.84z" fill="#34A853" />
                      <path d="M6.96,13.1a5.1,5.1 0 0 1 0,-3.2V7.24H2.88a9.9,9.9 0 0 0 0,9.52l4.08,-3.66z" fill="#FBBC05" />
                      <path d="M12,6.4c1.32,0 2.5,0.45 3.44,1.35l2.58,-2.58C16.46,3.61 14.43,3 12,3C8.46,3 5.43,4.92 3.96,7.84l4.08,3.22c0.71,-2.13 2.7,-3.66 5.04,-3.66z" fill="#EA4335" />
                    </g>
                  </svg>
                  <span>Sign in with Google (SSO)</span>
                </div>
              )}
            </button>
          </div>


        </div>
      </div>
    </div>
  );
}
