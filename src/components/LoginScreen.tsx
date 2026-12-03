import React, { useState } from 'react';
import { UserProfile, DEFAULT_USER_AVATAR } from '../types/amigo';
import { Button } from './ui/Button';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import logoAmigo from '../assets/images/amigoLogo2.jpg';
import { supabase, translateAuthError } from '../lib/supabaseClient';

interface LoginScreenProps {
  initialEmail?: string;
  initialPassword?: string;
  onLoginSuccess: (profile: UserProfile, emailEntered?: string, passwordEntered?: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialEmail = '',
  initialPassword = '',
  onLoginSuccess,
}) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState(initialPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Registration fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPhone, setRegPhone] = useState('+598 ');
  const [regNeighborhood, setRegNeighborhood] = useState('Pocitos, Montevideo');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(translateAuthError(error.message));
        setLoading(false);
        return;
      }

      if (data.user) {
        const u = data.user;
        const meta = u.user_metadata || {};

        const { data: dbProfile, error: dbError } = await supabase
          .from('users')
          .select('*')
          .eq('id', u.id)
          .maybeSingle();

        if (dbError) {
          console.error('Error al leer perfil desde public.users:', dbError.message);
        }

        const normalizeRole = (rawRole: unknown): UserProfile['role'] => {
          const val = typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : '';
          if (val === 'admin' || val === 'business' || val === 'standard') return val;
          return 'standard';
        };

        const profile: UserProfile = dbProfile
          ? {
              id: dbProfile.id,
              email: dbProfile.email || u.email || email.trim(),
              username: dbProfile.username || meta.username || email.split('@')[0] || 'Usuario',
              role: normalizeRole(dbProfile.role ?? meta.role),
              phone: dbProfile.phone || '+598 99 000 000',
              score: dbProfile.score ?? 50,
              avatarUrl: dbProfile.avatar_url || meta.avatarUrl || DEFAULT_USER_AVATAR,
              neighborhood: dbProfile.neighborhood || 'Montevideo',
            }
          : {
              id: u.id,
              email: u.email || email.trim(),
              username: meta.username || email.split('@')[0] || 'Usuario',
              role: normalizeRole(meta.role),
              phone: meta.phone || '+598 99 000 000',
              score: 50,
              avatarUrl: meta.avatarUrl || DEFAULT_USER_AVATAR,
              neighborhood: meta.neighborhood || 'Montevideo',
            };

        onLoginSuccess(profile, email, password);
      } else {
        setErrorMsg('No se pudo obtener la sesión de usuario.');
        setLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al iniciar sesión');
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!regName || !regEmail || !regPassword) {
      setErrorMsg('Por favor completa todos los campos obligatorios.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: regEmail.trim(),
        password: regPassword,
        options: {
          data: {
            username: regName.trim(),
            role: 'standard',
            phone: regPhone || '+598 99 000 000',
            neighborhood: regNeighborhood || 'Montevideo',
          },
        },
      });

      if (error) {
        setErrorMsg(translateAuthError(error.message));
        setLoading(false);
        return;
      }

      const u = data.user;
      if (u) {
        const profile: UserProfile = {
          id: u.id,
          email: u.email || regEmail.trim(),
          username: regName.trim(),
          role: 'standard',
          phone: regPhone || '+598 99 000 000',
          score: 50,
          avatarUrl: DEFAULT_USER_AVATAR,
          neighborhood: regNeighborhood || 'Montevideo',
        };
        onLoginSuccess(profile, regEmail, regPassword);
      } else {
        setErrorMsg('Cuenta creada con éxito. Ya puedes iniciar sesión.');
        setIsRegistering(false);
        setLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrarse');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50/50 to-amber-100/60 flex items-center justify-center p-4 font-['Plus_Jakarta_Sans',sans-serif]">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-xl border border-amber-200/80 rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 animate-in fade-in zoom-in-95">
        
        {/* Header & Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-amber-100 border-2 border-amber-300 shadow-inner mb-3 overflow-hidden">
            <img src={logoAmigo} alt="AMIGO" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center justify-center gap-2">
            AMIGO
          </h1>
          <p className="text-xs text-slate-600 mt-1 font-medium">
            Red comunitaria inteligente de rescate y recuperación de mascotas
          </p>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex bg-amber-100/60 p-1 rounded-2xl mb-6 border border-amber-200">
          <button
            type="button"
            onClick={() => { setIsRegistering(false); setErrorMsg(''); }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              !isRegistering ? 'bg-white text-amber-900 shadow-md' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => { setIsRegistering(true); setErrorMsg(''); }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              isRegistering ? 'bg-white text-amber-900 shadow-md' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Crear Cuenta
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium animate-in shake">
            {errorMsg}
          </div>
        )}

        {!isRegistering ? (
          /* LOGIN FORM */
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Correo electrónico (Usuario)
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ej. usuario@correo.com"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Contraseña
                </label>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-11 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl font-extrabold text-sm shadow-lg">
              <span>{loading ? 'Ingresando...' : 'Ingresar'}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </form>
        ) : (
          /* REGISTRATION FORM */
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nombre completo
              </label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="ej. Ana Suárez"
                required
                className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Correo electrónico (Usuario)
              </label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="ej. usuario@correo.com"
                required
                className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                required
                className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono</label>
                <input
                  type="text"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Zona / Barrio</label>
                <input
                  type="text"
                  value={regNeighborhood}
                  onChange={(e) => setRegNeighborhood(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 font-medium">
              Para cuentas de Negocio o Veterinarias, contactar a la administracion.
            </div>

            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl font-extrabold text-sm shadow-lg mt-2">
              {loading ? 'Creando cuenta...' : 'Crear Cuenta y Entrar'}
            </Button>
          </form>
        )}

      </div>
    </div>
  );
};
