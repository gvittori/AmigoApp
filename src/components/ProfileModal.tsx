import React, { useRef, useState } from 'react';
import { UserProfile, DEFAULT_USER_AVATAR } from '../types/amigo';
import { X, Upload, Camera, CheckCircle2, Heart, RotateCcw, MapPin, Phone, Mail } from 'lucide-react';
import { Button } from './ui/Button';

interface ProfileModalProps {
  currentUser: UserProfile;
  onUpdateAvatar: (avatarUrl: string) => Promise<void>;
  onGoToMyPets: () => void;
  onClose: () => void;
}

const resizeImageToDataUrl = (file: File, maxSize = 320): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Error al cargar el archivo.'));
    reader.readAsDataURL(file);
  });
};

export const ProfileModal: React.FC<ProfileModalProps> = ({
  currentUser,
  onUpdateAvatar,
  onGoToMyPets,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(currentUser.avatarUrl || DEFAULT_USER_AVATAR);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMsg({ type: 'error', text: 'Por favor selecciona un archivo de imagen válido.' });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPreviewUrl(dataUrl);
      await onUpdateAvatar(dataUrl);
      setStatusMsg({ type: 'success', text: 'Imagen de perfil actualizada.' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'No se pudo actualizar la imagen.' });
    } finally {
      setSaving(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      setPreviewUrl(DEFAULT_USER_AVATAR);
      await onUpdateAvatar(DEFAULT_USER_AVATAR);
      setStatusMsg({ type: 'success', text: 'Imagen restaurada al perfil por defecto.' });
    } catch {
      setStatusMsg({ type: 'error', text: 'No se pudo restaurar la imagen.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-amber-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-6 py-4 flex items-center justify-between border-b border-amber-100">
          <h2 className="text-base font-black text-slate-900">Mi Perfil</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-amber-100 flex items-center justify-center text-slate-600 transition"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Avatar + Upload trigger */}
          <div className="flex flex-col items-center text-center">
            <div className="relative group">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                className="w-24 h-24 rounded-full overflow-hidden border-3 border-amber-400 shadow-lg bg-amber-50 focus:outline-none hover:brightness-95 transition"
                title="Cambiar imagen de perfil"
              >
                <img
                  src={previewUrl || DEFAULT_USER_AVATAR}
                  alt={currentUser.username}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center shadow-md border-2 border-white transition"
                title="Subir imagen"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <h3 className="text-lg font-black text-slate-900 mt-3">{currentUser.username}</h3>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
              <Button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                className="text-xs py-2 px-4"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{saving ? 'Subiendo...' : 'Subir imagen de perfil'}</span>
              </Button>

              {previewUrl !== DEFAULT_USER_AVATAR && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetDefault}
                  disabled={saving}
                  className="text-xs py-2 px-3"
                  title="Usar dibujo por defecto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Por defecto</span>
                </Button>
              )}
            </div>
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}
            >
              {statusMsg.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* User details */}
          <div className="bg-amber-50/50 border border-amber-200/80 rounded-2xl p-4 space-y-2 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate font-semibold">{currentUser.email}</span>
            </div>
            {currentUser.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-semibold">{currentUser.phone}</span>
              </div>
            )}
            {currentUser.neighborhood && (
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-semibold">{currentUser.neighborhood}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                onClose();
                onGoToMyPets();
              }}
              className="flex-1 text-xs py-2.5"
            >
              <Heart className="w-4 h-4 text-amber-600" />
              <span>Ir a Mis Mascotas</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs py-2.5"
            >
              Cerrar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
