import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';
import { Menu, X, LayoutDashboard, FilePlus, Shield, LogOut } from 'lucide-react';

export default function Navbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const navLinks = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/reports/new', label: t('nav.newReport'), icon: FilePlus },
  ];

  if (user.is_admin) {
    navLinks.push({ to: '/admin', label: t('nav.admin'), icon: Shield });
  }

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="sticky top-0 z-40 bg-navy-700 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-white font-semibold text-lg cursor-pointer shrink-0"
          >
            <span className="text-gold-400">G</span>
            <span className="hidden sm:inline">{t('app.name')}</span>
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-1 ml-8">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
                    transition-colors duration-150 cursor-pointer
                    ${
                      isActive(link.to)
                        ? 'text-gold-400 bg-white/10'
                        : 'text-white/75 hover:text-white hover:bg-white/5'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Right side */}
          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher />
            <div className="h-5 w-px bg-white/20" />
            <span className="text-white/80 text-sm">{user.name || user.email}</span>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm
                         text-white/70 hover:text-white hover:bg-white/10
                         transition-colors duration-150 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">{t('nav.logout')}</span>
            </button>
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden text-white p-2 cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden bg-navy-700 border-t border-white/10 pb-4">
          <div className="px-4 pt-2 space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium
                    transition-colors duration-150 cursor-pointer
                    ${
                      isActive(link.to)
                        ? 'text-gold-400 bg-white/10'
                        : 'text-white/75 hover:text-white hover:bg-white/5'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  {link.label}
                </Link>
              );
            })}
          </div>
          <div className="px-4 pt-3 mt-2 border-t border-white/10 flex items-center justify-between">
            <span className="text-white/80 text-sm">{user.name || user.email}</span>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <button
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm
                           text-white/70 hover:text-white hover:bg-white/10
                           transition-colors duration-150 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                {t('nav.logout')}
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
