import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://wnzhuectsoezrzbuboec.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_hc0lqFZm32DY6QGrjvc28g_kQLPCub0';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  },
});

export const createEphemeralClient = () => {
  const memStorage: Record<string, string> = {};
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: `sb-ephemeral-${Date.now()}`,
      storage: {
        getItem: (key: string) => memStorage[key] ?? null,
        setItem: (key: string, val: string) => {
          memStorage[key] = val;
        },
        removeItem: (key: string) => {
          delete memStorage[key];
        },
      },
    },
  });
};

export const translateAuthError = (message?: string): string => {
  if (!message) return 'Ocurrió un error inesperado.';
  const lower = message.toLowerCase();
  if (lower.includes('user already registered') || lower.includes('already been registered') || lower.includes('email_exists')) {
    return 'Este correo ya está registrado.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid format')) {
    return 'El formato del correo electrónico no es válido.';
  }
  if (lower.includes('token has expired') || lower.includes('invalid token') || lower.includes('otp_expired') || lower.includes('token is invalid')) {
    return 'El código de verificación es inválido o expiró. Solicita uno nuevo.';
  }
  if (lower.includes('new password should be different') || lower.includes('same_password')) {
    return 'La nueva contraseña debe ser diferente a la anterior.';
  }
  if (lower.includes('user not found')) {
    return 'No encontramos un usuario registrado con ese correo.';
  }
  if (lower.includes('rate limit')) {
    return 'Demasiados intentos. Intenta nuevamente en unos minutos.';
  }
  if (lower.includes('error sending recovery email') || lower.includes('error sending email')) {
    return 'No se pudo enviar el correo de recuperación desde el servidor (revisa la configuración SMTP y la plantilla Reset Password en Supabase).';
  }
  return message;
};
