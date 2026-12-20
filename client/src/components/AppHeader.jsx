import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LogOut, LayoutDashboard } from 'lucide-react';
import { Logo } from './Logo';
import { Avatar } from './Avatar';
import { useAuth } from '../context/AuthContext';

/**
 * Full-width edge-aligned header shared across Landing and Dashboard pages.
 * Keeps logo anchored to the far-left corner and user/auth controls to the far-right corner.
 */
export function AppHeader({ showNav = false }) {
  const { user, logout } = useAuth();

  return (
    <header className="no-print sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left corner — Brand Logo */}
        <Link to="/" className="group inline-flex shrink-0 items-center">
          <Logo />
        </Link>

        {/* Center nav links (Landing page) */}
        {showNav && (
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-indigo-600">
              Features
            </a>
            <a href="#workflow" className="transition-colors hover:text-indigo-600">
              How it works
            </a>
            <a href="#roles" className="transition-colors hover:text-indigo-600">
              Permissions
            </a>
          </nav>
        )}

        {/* Right corner — Auth / User Profile Controls */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          {user ? (
            <>
              {showNav && (
                <Link
                  to="/"
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-indigo-600" />
                  Workspace
                </Link>
              )}
              <div className="hidden h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 sm:flex">
                <Avatar name={user.name} color={user.avatarColor} size="xs" />
                <div className="text-left leading-none">
                  <p className="text-xs font-semibold text-slate-900">{user.name}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Sign in
              </Link>
              <Link
                to="/auth?mode=register"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-4 text-sm font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-100 active:scale-[0.98]"
              >
                Get started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
