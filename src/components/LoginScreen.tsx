import React, { useState } from 'react';
import { UserProfile, DEFAULT_USER_AVATAR } from '../types/amigo';
import { Button } from './ui/Button';
import { Mail, Lock, Eye, EyeOff, ArrowRight, KeyRound, ArrowLeft, CheckCircle2 } from 'lucide-react';
import logoAmigo from '../assets/images/amigoLogo2.jpg';
import { supabase, translateAuthError } from '../lib/supabaseClient';

interface LoginScreenProps {
  initialEmail?: string;
  initialPassword?: string;
  onRecoveryLock?: (locked: boolean) => void;
  onLoginSuccess: (profile: UserProfile, emailEntered?: string, passwordEntered?: string) => void;
}

type RecoveryStep = 'none' | 'request' | 'verify';

const normalizeRole = (rawRole: unknown): UserProfile['role'] => {
  const val = typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : '';
  if (val === 'admin' || val === 'business' || val === 'standard') return val;
  return 'standard';
};

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialEmail = '',
  initialPassword = '',
  onRecoveryLock,
  onLoginSuccess,
}) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<RecoveryStep>('none');

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState(initialPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Registration fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regPhone, setRegPhone] = useState('+598 ');
  const [regNeighborhood, setRegNeighborhood] = useState('Pocitos, Montevideo');

  // Password recovery OTP fields
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const buildProfileFromAuthUser = async (u: any, fallbackEmail: string): Promise<UserProfile> => {
    const meta = u.user_metadata || {};
    const { data: dbProfile, error: dbError } = await supabase
      .from('users')
      .select('*')
      .eq('id', u.id)
      .maybeSingle();

    if (dbError) {
      console.error('Error al leer perfil desde public.users:', dbError.message);
    }

    return dbProfile
      ? {
          id: dbProfile.id,
          email: dbProfile.email || u.email || fallbackEmail,
          username: dbProfile.username || meta.username || fallbackEmail.split('@')[0] || 'Usuario',
          role: normalizeRole(dbProfile.role ?? meta.role),
          phone: dbProfile.phone || '+598 99 000 000',
          score: dbProfile.score ?? 50,
          avatarUrl: dbProfile.avatar_url || meta.avatarUrl || DEFAULT_USER_AVATAR,
          neighborhood: dbProfile.neighborhood || 'Montevideo',
        }
      : {
          id: u.id,
          email: u.email || fallbackEmail,
          username: meta.username || fallbackEmail.split('@')[0] || 'Usuario',
          role: normalizeRole(meta.role),
          phone: meta.phone || '+598 99 000 000',
          score: 50,
          avatarUrl: meta.avatarUrl || DEFAULT_USER_AVATAR,
          neighborhood: meta.neighborhood || 'Montevideo',
        };
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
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
        const profile = await buildProfileFromAuthUser(data.user, email.trim());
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
    setSuccessMsg('');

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
        setSuccessMsg('Cuenta creada con éxito. Ya puedes iniciar sesión.');
        setIsRegistering(false);
        setLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrarse');
      setLoading(false);
    }
  };

  const handleOpenRecovery = () => {
    setErrorMsg('');
    setSuccessMsg('');
    setRecoveryEmail(email.trim());
    setOtpCode('');
    setNewPassword('');
    setShowNewPassword(false);
    setRecoveryStep('request');
  };

  const handleBackToLogin = () => {
    onRecoveryLock?.(false);
    setErrorMsg('');
    setSuccessMsg('');
    if (recoveryEmail.trim()) {
      setEmail(recoveryEmail.trim());
    }
    setRecoveryStep('none');
    setIsRegistering(false);
  };

  const handleSendRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const targetEmail = recoveryEmail.trim();
    if (!targetEmail) {
      setErrorMsg('Ingresa tu correo electrónico para enviarte el código.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail);
      if (error) {
        setErrorMsg(translateAuthError(error.message));
        return;
      }

      setSuccessMsg('Te enviamos un código de verificación a tu correo.');
      setRecoveryStep('verify');
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo enviar el código de recuperación.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const targetEmail = recoveryEmail.trim();
    const token = otpCode.trim();

    if (!token || token.length < 6 || token.length > 8) {
      setErrorMsg('Ingresa el código de verificación (6 a 8 dígitos).');
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    onRecoveryLock?.(true);
    try {
      const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token,
        type: 'recovery',
      });

      if (verifyError) {
        onRecoveryLock?.(false);
        setErrorMsg(translateAuthError(verifyError.message));
        setLoading(false);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        onRecoveryLock?.(false);
        setErrorMsg(translateAuthError(updateError.message));
        setLoading(false);
        return;
      }

      setSuccessMsg('¡Contraseña actualizada con éxito! Ingresando a tu cuenta...');

      const authUser = verifyData.user || (await supabase.auth.getUser()).data.user;
      if (authUser) {
        const profile = await buildProfileFromAuthUser(authUser, targetEmail);
        setTimeout(() => {
          onRecoveryLock?.(false);
          onLoginSuccess(profile, targetEmail, newPassword);
        }, 900);
      } else {
        setTimeout(() => {
          onRecoveryLock?.(false);
          setEmail(targetEmail);
          setPassword('');
          setRecoveryStep('none');
          setLoading(false);
        }, 900);
      }
    } catch (err: any) {
      onRecoveryLock?.(false);
      setErrorMsg(err?.message || 'No se pudo actualizar la contraseña.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-b from-orange-50/80 via-white to-orange-50/30 flex flex-col justify-center py-8 px-5 sm:px-6 font-['Plus_Jakarta_Sans',sans-serif] overflow-x-hidden">
      {/* Top soft warm-orange native header accent */}
      <div className="w-full max-w-md mx-auto pb-6 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-white border-2 border-orange-200/80 shadow-sm mb-3 overflow-hidden">
          <img src={logoAmigo} alt="AMIGO" className="w-full h-full object-cover" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          AMIGO
        </h1>
        <p className="text-xs text-slate-600 mt-1 font-medium leading-relaxed">
          Red comunitaria inteligente de rescate y recuperación de mascotas
        </p>
      </div>

      {/* Full-bleed white native form area */}
      <div className="w-full max-w-md mx-auto">
        {recoveryStep === 'none' && (
          <div className="flex bg-orange-50/80 p-1 rounded-2xl mb-6 border border-orange-200/70">
            <button
              type="button"
              onClick={() => {
                setIsRegistering(false);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${
                !isRegistering
                  ? 'bg-white text-amber-800 shadow-sm border border-orange-100'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegistering(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${
                isRegistering
                  ? 'bg-white text-amber-800 shadow-sm border border-orange-100'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Crear Cuenta
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl font-semibold">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-2xl font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {recoveryStep === 'request' ? (
          /* RECOVERY STEP 1: REQUEST 6-DIGIT OTP CODE */
          <form onSubmit={handleSendRecoveryCode} className="space-y-4">
            <div className="bg-orange-50/50 border border-orange-200/70 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-amber-800 font-extrabold text-sm">
                <KeyRound className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Recuperar contraseña</span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Ingresa tu correo y te enviaremos un código de verificación para restablecerla dentro de la app.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-orange-500/70" />
                <input
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="ej. usuario@correo.com"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl font-extrabold text-sm shadow-md">
              <span>{loading ? 'Enviando código...' : 'Enviar código'}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>

            <button
              type="button"
              onClick={handleBackToLogin}
              className="w-full py-2.5 text-xs font-bold text-slate-600 hover:text-amber-800 flex items-center justify-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a Iniciar Sesión</span>
            </button>
          </form>
        ) : recoveryStep === 'verify' ? (
          /* RECOVERY STEP 2: VERIFY OTP CODE (6-8 DIGITS) & SAVE NEW PASSWORD */
          <form onSubmit={handleVerifyAndSavePassword} className="space-y-4">
            <div className="bg-orange-50/50 border border-orange-200/70 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-amber-800 font-extrabold text-sm">
                <KeyRound className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Ingresa tu código</span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Escribe el código de verificación enviado a <strong className="text-slate-800">{recoveryEmail}</strong> y define tu nueva contraseña.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Código de verificación
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="Código de verificación"
                required
                className="w-full px-4 py-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-center text-base font-extrabold tracking-[0.25em] placeholder:tracking-normal placeholder:font-semibold placeholder:text-xs focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nueva contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-orange-500/70" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  className="w-full pl-10 pr-11 py-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute inset-y-0 right-3.5 flex items-center text-slate-400 hover:text-amber-700 transition-colors"
                  aria-label={showNewPassword ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
                  title={showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl font-extrabold text-sm shadow-md">
              <span>{loading ? 'Guardando...' : 'Guardar nueva contraseña'}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={handleSendRecoveryCode}
                className="text-xs font-bold text-amber-700 hover:text-orange-600 transition"
              >
                Reenviar código
              </button>
              <button
                type="button"
                onClick={handleBackToLogin}
                className="text-xs font-bold text-slate-600 hover:text-amber-800 flex items-center gap-1 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Iniciar Sesión</span>
              </button>
            </div>
          </form>
        ) : !isRegistering ? (
          /* LOGIN FORM */
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Correo electrónico (Usuario)
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-orange-500/70" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ej. usuario@correo.com"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-orange-500/70" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-11 py-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-3.5 flex items-center text-slate-400 hover:text-amber-700 transition-colors"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex justify-end mt-2">
                <button
                  type="button"
                  onClick={handleOpenRecovery}
                  className="text-xs font-bold text-amber-700 hover:text-orange-600 transition"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl font-extrabold text-sm shadow-md">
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
                className="w-full px-4 py-2.5 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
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
                className="w-full px-4 py-2.5 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contraseña
              </label>
              <div className="relative">
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  className="w-full pl-4 pr-11 py-2.5 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="absolute inset-y-0 right-3.5 flex items-center text-slate-400 hover:text-amber-700 transition-colors"
                  aria-label={showRegPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showRegPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono</label>
                <input
                  type="text"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Zona / Barrio</label>
                <input
                  type="text"
                  value={regNeighborhood}
                  onChange={(e) => setRegNeighborhood(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-orange-200/80 bg-orange-50/20 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
                />
              </div>
            </div>

            <div className="p-3 bg-orange-50/70 border border-orange-200/80 rounded-2xl text-[11px] text-amber-900 font-medium">
              Para cuentas de Negocio o Veterinarias, contactar a la administración.
            </div>

            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl font-extrabold text-sm shadow-md mt-2">
              {loading ? 'Creando cuenta...' : 'Crear Cuenta y Entrar'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
