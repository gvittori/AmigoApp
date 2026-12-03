import React from 'react';
import { UserProfile, DEFAULT_USER_AVATAR } from '../types/amigo';
import { Shield, LogOut } from 'lucide-react';
import logoAmigo from '../assets/images/logoAmigo.jpg';

interface NavbarProps {
  currentUser: UserProfile;
  onOpenProfile: () => void;
  onOpenAdminPanel?: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  onOpenProfile,
  onOpenAdminPanel,
  onLogout,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-amber-200/60 px-4 py-3 flex items-center justify-between shadow-sm">
      {/* Zone 1: Desktop Brand + User Avatar & Name/Role Tag on the Left */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="hidden md:flex items-center gap-2.5 pr-3 border-r border-amber-200/70 shrink-0">
          <img
            src={logoAmigo}
            alt="AMIGO"
            className="w-10 h-10 rounded-2xl object-cover shadow-md border border-amber-200"
          />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5">
              AMIGO
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          {/* User Avatar */}
          <button
            onClick={onOpenProfile}
            className="w-9 h-9 rounded-full overflow-hidden border-2 border-amber-400 hover:border-amber-500 transition-colors focus:outline-none shadow-sm bg-amber-50 shrink-0"
            title="Mi Perfil / Cambiar Imagen"
          >
            <img
              src={currentUser.avatarUrl || DEFAULT_USER_AVATAR}
              alt={currentUser.username}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </button>

          {/* User Name & Role Tag */}
          <div className="flex flex-col items-start text-left leading-tight min-w-0">
            <span className="text-[11px] font-bold text-slate-500 truncate max-w-[140px] sm:max-w-[180px]">
              {currentUser.username}
            </span>
            <span className={`mt-0.5 px-1.5 py-0.5 rounded text-[9px] uppercase font-black ${
              currentUser.role === 'admin'
                ? 'bg-purple-100 text-purple-800'
                : currentUser.role === 'business'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
            }`}>
              {currentUser.role === 'admin' ? 'Admin' : currentUser.role === 'business' ? 'Negocio' : 'Estándar'}
            </span>
          </div>

          {currentUser.role === 'admin' && onOpenAdminPanel && (
            <button
              onClick={onOpenAdminPanel}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-100 border border-purple-300 text-purple-900 text-xs font-extrabold hover:bg-purple-200 transition shadow-sm shrink-0"
              title="Panel de Administración"
            >
              <Shield className="w-4 h-4 text-purple-700" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}
        </div>
      </div>

      {/* Zone 2: Subtitle for desktop */}
      <div className="hidden lg:flex items-center gap-6 text-xs text-slate-600 font-medium">
        <span>Red comunitaria de rescate y recuperación de mascotas</span>
      </div>

      {/* Zone 3: Right Corner (Logout only) */}
      <div className="flex items-center shrink-0">
        <button
          onClick={onLogout}
          className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 transition"
          title="Cerrar Sesión"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
