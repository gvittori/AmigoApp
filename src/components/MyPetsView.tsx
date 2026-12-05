import React, { useState, useRef } from 'react';
import {
  DogProfile,
  UserProfile,
  PetSpecies,
  AgeGroup,
  suggestAgeGroupFromBirthDate,
  formatAgeFromBirthDate,
  DEFAULT_USER_AVATAR,
  DEFAULT_PET_FACE_PLACEHOLDER,
  DEFAULT_PET_BODY_PLACEHOLDER,
} from '../types/amigo';
import { PetAppearanceFields } from './ui/PetAppearanceFields';
import { DOG_BREEDS, CAT_BREEDS } from '../data/mockData';
import {
  Award,
  Plus,
  Phone,
  AlertTriangle,
  Pill,
  ChevronRight,
  Check,
  Upload,
  RotateCcw,
  Camera,
  ZoomIn,
  ZoomOut,
  X,
  Edit2,
  ShieldAlert,
  Fingerprint,
} from 'lucide-react';
import { Input } from './ui/Input';
import { Switch } from './ui/Switch';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface MyPetsViewProps {
  currentUser: UserProfile;
  userDogs: DogProfile[];
  onAddDog: (dog: DogProfile) => Promise<void> | void;
  onUpdateDog?: (dog: DogProfile) => Promise<void>;
  onUpdateDogPhoto?: (dogId: string, photoType: 'face' | 'body', photoUrl: string) => Promise<void>;
  onReportLostPet?: (dog: DogProfile) => void;
}

const COLOR_DOT_CLASSES: Record<string, string> = {
  Blanco: 'bg-white border border-slate-300',
  Negro: 'bg-slate-900 border border-slate-900',
  Marrón: 'bg-amber-900 border border-amber-950',
  Canela: 'bg-amber-400 border border-amber-500',
  Gris: 'bg-slate-400 border border-slate-500',
  Atigrado: 'bg-gradient-to-tr from-amber-900 via-amber-500 to-slate-800 border border-amber-800',
  Naranja: 'bg-orange-500 border border-orange-600',
};

const resizePetPhotoToDataUrl = (file: File, maxSize = 480): Promise<string> => {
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

export const MyPetsView: React.FC<MyPetsViewProps> = ({
  currentUser,
  userDogs,
  onAddDog,
  onUpdateDog,
  onUpdateDogPhoto,
  onReportLostPet,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingDog, setEditingDog] = useState<DogProfile | null>(null);
  const [formStep, setFormStep] = useState(1);
  const [savingDog, setSavingDog] = useState(false);
  const [saveError, setSaveError] = useState('');

  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const bodyInputRef = useRef<HTMLInputElement | null>(null);
  const viewerPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const pinchDistanceRef = useRef<number | null>(null);

  // Photo viewer / zoom modal state
  const [selectedPhoto, setSelectedPhoto] = useState<{
    dogId: string;
    dogName: string;
    photoType: 'face' | 'body';
    url: string;
  } | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(0);
  const [updatingViewerPhoto, setUpdatingViewerPhoto] = useState(false);
  const [viewerStatus, setViewerStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const ZOOM_LABELS = ['100%', '150%', '200%', '250%', '300%'];
  const ZOOM_CLASSES = [
    'max-w-full max-h-full w-auto h-auto object-contain rounded-2xl',
    'w-[150%] max-w-none h-auto rounded-2xl',
    'w-[200%] max-w-none h-auto rounded-2xl',
    'w-[250%] max-w-none h-auto rounded-2xl',
    'w-[300%] max-w-none h-auto rounded-2xl',
  ];

  // Form state
  const [newName, setNewName] = useState('');
  const [species, setSpecies] = useState<PetSpecies>('PERRO');
  const [newBreed, setNewBreed] = useState(DOG_BREEDS[0]);
  const [gender, setGender] = useState<'Macho' | 'Hembra' | 'Desconocido'>('Macho');
  const [birthDate, setBirthDate] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('Desconocida');
  const [headColor, setHeadColor] = useState<string[]>([]);
  const [bodyColor, setBodyColor] = useState<string[]>([]);
  const [takesMeds, setTakesMeds] = useState(false);
  const [isAggressive, setIsAggressive] = useState(false);
  const [contactPhone, setContactPhone] = useState(currentUser.phone);
  const [facePhotoPreview, setFacePhotoPreview] = useState<string>('');
  const [bodyPhotoPreview, setBodyPhotoPreview] = useState<string>('');
  const [photoError, setPhotoError] = useState('');

  const currentBreeds = species === 'PERRO' ? DOG_BREEDS : CAT_BREEDS;

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'face' | 'body'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');

    if (!file.type.startsWith('image/')) {
      setPhotoError('Selecciona un archivo de imagen válido.');
      return;
    }

    try {
      const dataUrl = await resizePetPhotoToDataUrl(file);
      if (target === 'face') {
        setFacePhotoPreview(dataUrl);
      } else {
        setBodyPhotoPreview(dataUrl);
      }
    } catch (err: any) {
      setPhotoError(err?.message || 'No se pudo procesar la imagen.');
    } finally {
      e.target.value = '';
    }
  };

  const handleViewerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedPhoto) return;
    setViewerStatus(null);

    if (!file.type.startsWith('image/')) {
      setViewerStatus({ type: 'error', text: 'Selecciona un archivo de imagen válido.' });
      e.target.value = '';
      return;
    }

    setUpdatingViewerPhoto(true);
    try {
      const dataUrl = await resizePetPhotoToDataUrl(file, 720);
      if (onUpdateDogPhoto) {
        await onUpdateDogPhoto(selectedPhoto.dogId, selectedPhoto.photoType, dataUrl);
      }
      setSelectedPhoto((prev) => (prev ? { ...prev, url: dataUrl } : prev));
      setZoomLevel(0);
      setViewerStatus({ type: 'success', text: 'Foto actualizada correctamente.' });
    } catch (err: any) {
      setViewerStatus({ type: 'error', text: err?.message || 'No se pudo actualizar la foto.' });
    } finally {
      setUpdatingViewerPhoto(false);
      e.target.value = '';
    }
  };

  const openPhotoViewer = (dog: DogProfile, photoType: 'face' | 'body', url: string) => {
    setSelectedPhoto({
      dogId: dog.id,
      dogName: dog.name,
      photoType,
      url,
    });
    setZoomLevel(0);
    setViewerStatus(null);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistanceRef.current = Math.hypot(dx, dy);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchDistanceRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const diff = dist - pinchDistanceRef.current;
      if (Math.abs(diff) > 35) {
        setZoomLevel((prev) =>
          diff > 0 ? Math.min(ZOOM_CLASSES.length - 1, prev + 1) : Math.max(0, prev - 1)
        );
        pinchDistanceRef.current = dist;
      }
    }
  };

  const handleTouchEnd = () => {
    pinchDistanceRef.current = null;
  };

  const resetForm = () => {
    setEditingDog(null);
    setNewName('');
    setSpecies('PERRO');
    setNewBreed(DOG_BREEDS[0]);
    setGender('Macho');
    setBirthDate('');
    setAgeGroup('Desconocida');
    setHeadColor([]);
    setBodyColor([]);
    setTakesMeds(false);
    setIsAggressive(false);
    setFacePhotoPreview('');
    setBodyPhotoPreview('');
    setPhotoError('');
    setSaveError('');
    setFormStep(1);
  };

  const openCreateModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  const openEditModal = (dog: DogProfile) => {
    setEditingDog(dog);
    setNewName(dog.name);
    setSpecies(dog.species);
    setNewBreed(dog.breed || (dog.species === 'PERRO' ? DOG_BREEDS[0] : CAT_BREEDS[0]));
    setGender(dog.gender || 'Macho');
    setBirthDate(dog.birthDate || '');
    setAgeGroup(dog.ageGroup || 'Desconocida');
    setHeadColor([...(dog.headColor || []).slice(0, 2)]);
    setBodyColor([...(dog.bodyColor || []).slice(0, 2)]);
    setTakesMeds(Boolean(dog.takesMedication));
    setIsAggressive(Boolean(dog.isAggressive));
    setFacePhotoPreview(
      dog.facePhotoUrl && dog.facePhotoUrl !== DEFAULT_PET_FACE_PLACEHOLDER ? dog.facePhotoUrl : ''
    );
    setBodyPhotoPreview(
      dog.photoUrl && dog.photoUrl !== DEFAULT_PET_BODY_PLACEHOLDER ? dog.photoUrl : ''
    );
    setPhotoError('');
    setSaveError('');
    setFormStep(1);
    setShowAddModal(true);
  };

  const handleBirthDateChange = (val: string) => {
    setBirthDate(val);
    if (val) {
      setAgeGroup(suggestAgeGroupFromBirthDate(val));
    }
  };

  const handleSavePet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newBreed.trim()) {
      setSaveError('Completa el nombre y la raza de la mascota.');
      return;
    }

    setSaveError('');
    setSavingDog(true);
    try {
      const petPayload: DogProfile = {
        id: editingDog ? editingDog.id : `dog-${Date.now()}`,
        ownerId: currentUser.id,
        name: newName.trim(),
        species,
        breed: newBreed,
        birthDate: birthDate || null,
        ageGroup,
        headColor: headColor.slice(0, 2),
        bodyColor: bodyColor.slice(0, 2),
        takesMedication: takesMeds,
        isAggressive,
        facePhotoUrl: facePhotoPreview || DEFAULT_PET_FACE_PLACEHOLDER,
        photoUrl: bodyPhotoPreview || DEFAULT_PET_BODY_PLACEHOLDER,
        noseprintId: editingDog?.noseprintId,
        gender,
      };

      if (editingDog && onUpdateDog) {
        await onUpdateDog(petPayload);
      } else {
        await onAddDog(petPayload);
      }

      resetForm();
      setShowAddModal(false);
    } catch (err: any) {
      setSaveError(err?.message || 'No se pudo guardar la mascota.');
    } finally {
      setSavingDog(false);
    }
  };

  const petCountLabel = `${userDogs.length} ${userDogs.length === 1 ? 'Mascota' : 'Mascotas'}`;

  return (
    <div className="w-full min-h-[calc(100vh-130px)] bg-gradient-to-br from-amber-50/80 via-orange-50/30 to-rose-50/40 pb-28 px-4 py-6 max-w-4xl mx-auto relative overflow-hidden">
      {/* Decorative ambient background blobs */}
      <div className="absolute top-12 right-[-5%] w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-12 left-[-5%] w-80 h-80 rounded-full bg-rose-400/10 blur-3xl pointer-events-none"></div>

      {/* User profile summary banner */}
      <Card className="relative z-10 mb-8 flex flex-col sm:flex-row items-center gap-6 bg-white/90 backdrop-blur-xl border border-amber-200/80 shadow-xl shadow-amber-500/5">
        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-amber-400 shrink-0 shadow-md">
          <img
            src={currentUser.avatarUrl || DEFAULT_USER_AVATAR}
            alt={currentUser.username}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="flex-1 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white font-extrabold text-[10px] tracking-wider uppercase shadow-sm">
              Dueño Verificado 🇺🇾
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900">{currentUser.username}</h2>
          <p className="text-xs text-slate-600 mt-0.5">{currentUser.neighborhood} (Uruguay)</p>
          <div className="flex items-center justify-center sm:justify-start gap-3 mt-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold shadow-sm">
              <Award className="w-4 h-4 text-amber-600" />
              <span>{currentUser.score} Estrellas de Rescate</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
              <Phone className="w-3.5 h-3.5 text-amber-600" />
              <span>{currentUser.phone}</span>
            </span>
          </div>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="w-4 h-4" />
          <span>Registrar Mascota</span>
        </Button>
      </Card>

      {/* Pets list header */}
      <div className="relative z-10 flex items-center justify-between mb-4">
        <h3 className="text-lg font-black text-slate-900">
          Mis mascotas
        </h3>
        <span className="text-xs font-extrabold text-amber-900 bg-amber-100 px-3 py-1 rounded-full border border-amber-200 shadow-sm">
          {petCountLabel}
        </span>
      </div>

      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {userDogs.length === 0 && (
          <Card className="sm:col-span-2 bg-white/90 border border-amber-200/80 p-8 text-center">
            <p className="text-sm font-extrabold text-slate-800">Aún no tienes mascotas registradas</p>
            <p className="text-xs text-slate-500 mt-1">
              Toca el botón &quot;Registrar Mascota&quot; para agregar tu primera mascota a tu perfil.
            </p>
          </Card>
        )}
        {userDogs.map((dog) => {
          const face = dog.facePhotoUrl || DEFAULT_PET_FACE_PLACEHOLDER;
          const body = dog.photoUrl || DEFAULT_PET_BODY_PLACEHOLDER;
          const speciesLabel = dog.species === 'GATO' ? 'Gato' : 'Perro';
          const breedLabel = dog.breed?.trim();
          const exactAge = formatAgeFromBirthDate(dog.birthDate);
          const ageGroupLabel =
            dog.ageGroup && dog.ageGroup !== 'Desconocida' ? dog.ageGroup : null;
          const metaParts = [dog.gender, exactAge, ageGroupLabel].filter(Boolean);
          const uniqueColors = Array.from(
            new Set([...(dog.headColor || []), ...(dog.bodyColor || [])])
          );
          const formattedBirthDate = dog.birthDate
            ? (() => {
                const parsed = new Date(`${dog.birthDate}T00:00:00`);
                return isNaN(parsed.getTime())
                  ? dog.birthDate
                  : parsed.toLocaleDateString('es-UY', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    });
              })()
            : null;
          const hasExtraDetails = Boolean(dog.noseprintId || formattedBirthDate);

          return (
            <Card
              key={dog.id}
              className="relative overflow-hidden group bg-white/95 backdrop-blur-xl border border-amber-200/80 shadow-lg shadow-amber-500/5 hover:shadow-xl transition-all p-4 flex flex-col justify-between"
            >
              <div className="flex flex-col">
                {/* Top Header: Name + subtle Species · Breed, Gender · Age · AgeGroup, Chips & Badges */}
                <div className="min-w-0">
                  <div className="flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                    <h4 className="text-base font-black text-slate-900 flex items-center gap-1.5 min-w-0">
                      <span className="shrink-0">{dog.species === 'GATO' ? '🐱' : '🐶'}</span>
                      <span className="truncate">{dog.name}</span>
                    </h4>
                    <span className="text-xs font-medium text-slate-500 truncate">
                      {speciesLabel}
                      {breedLabel ? ` · ${breedLabel}` : ''}
                    </span>
                  </div>

                  {metaParts.length > 0 && (
                    <div className="text-[11px] font-bold text-amber-900/90 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      {metaParts.map((part, idx) => (
                        <React.Fragment key={`${part}-${idx}`}>
                          {idx > 0 && <span className="text-amber-400">·</span>}
                          <span>{part}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}

                  {(uniqueColors.length > 0 || dog.takesMedication || dog.isAggressive) && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {uniqueColors.map((color) => (
                        <span
                          key={color}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50/90 border border-amber-200/80 text-[10px] font-bold text-slate-700"
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              COLOR_DOT_CLASSES[color] || 'bg-slate-300'
                            }`}
                          />
                          <span>{color}</span>
                        </span>
                      ))}
                      {dog.takesMedication && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-purple-100 text-purple-900 border border-purple-200">
                          <Pill className="w-3 h-3 text-purple-700" />
                          <span>Medicación</span>
                        </span>
                      )}
                      {dog.isAggressive && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-rose-100 text-rose-900 border border-rose-200">
                          <AlertTriangle className="w-3 h-3 text-rose-700" />
                          <span>Precaución</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Photos Row: Side-by-side Rostro & Cuerpo matching the map card style */}
                <div className="grid grid-cols-2 gap-2.5 mt-3">
                  <button
                    type="button"
                    onClick={() => openPhotoViewer(dog, 'face', face)}
                    className="h-28 sm:h-32 w-full rounded-2xl overflow-hidden border-2 border-amber-300 bg-amber-50 shadow-sm relative group cursor-pointer hover:ring-2 hover:ring-amber-400 active:scale-[0.99] transition focus:outline-none"
                    title="Ver o actualizar foto de rostro"
                  >
                    <img
                      src={face}
                      alt={`${dog.name} - Rostro`}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-1 left-1.5 bg-black/60 backdrop-blur-xs text-[10px] text-white font-extrabold px-2 py-0.5 rounded-md leading-none">
                      Rostro
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openPhotoViewer(dog, 'body', body)}
                    className="h-28 sm:h-32 w-full rounded-2xl overflow-hidden border-2 border-amber-200 bg-amber-50 shadow-sm relative group cursor-pointer hover:ring-2 hover:ring-amber-400 active:scale-[0.99] transition focus:outline-none"
                    title="Ver o actualizar foto de cuerpo"
                  >
                    <img
                      src={body}
                      alt={`${dog.name} - Cuerpo`}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-1 left-1.5 bg-black/60 backdrop-blur-xs text-[10px] text-white font-extrabold px-2 py-0.5 rounded-md leading-none">
                      Cuerpo
                    </span>
                  </button>
                </div>

                {/* Extra relevant details (full width below photos) */}
                {hasExtraDetails && (
                  <div className="w-full mt-2.5 px-3 py-2 rounded-2xl bg-amber-50/75 border border-amber-200/70 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
                    {formattedBirthDate && (
                      <span className="text-slate-600 font-medium">
                        Nacimiento:{' '}
                        <strong className="font-bold text-slate-800">{formattedBirthDate}</strong>
                      </span>
                    )}
                    {dog.noseprintId && (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-900">
                        <Fingerprint className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>Trufa: {dog.noseprintId}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Full-width Bottom Action Buttons */}
              <div className="flex items-center gap-2 mt-3.5 pt-3 border-t border-amber-100">
                <button
                  type="button"
                  onClick={() => openEditModal(dog)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-extrabold transition active:scale-95"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-700" />
                  <span>Editar</span>
                </button>
                {onReportLostPet && (
                  <button
                    type="button"
                    onClick={() => onReportLostPet(dog)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white text-xs font-extrabold shadow-sm transition active:scale-95"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Reportar pérdida</span>
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Modal for Registering / Editing Pet Profile */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-amber-200 rounded-3xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-amber-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {editingDog ? `Editar a ${editingDog.name}` : 'Registrar Perfil de Mascota'}
                </h3>
                <p className="text-xs text-slate-500">Paso {formStep} de 4</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:text-slate-900 font-bold"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            {editingDog && (
              <div className="grid grid-cols-4 gap-1.5 mb-4">
                {[
                  { step: 1, label: 'Básicos' },
                  { step: 2, label: 'Fotos' },
                  { step: 3, label: 'Detalles' },
                  { step: 4, label: 'Salud' },
                ].map((tab) => (
                  <button
                    key={tab.step}
                    type="button"
                    onClick={() => setFormStep(tab.step)}
                    className={`py-1.5 rounded-xl text-[11px] font-extrabold transition ${
                      formStep === tab.step
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {saveError && (
              <div className="mb-3 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl font-semibold">
                {saveError}
              </div>
            )}

            <form onSubmit={handleSavePet} className="space-y-4">
              {/* Step 1: Species & Basic Name */}
              {formStep === 1 && (
                <div className="space-y-4 animate-in fade-in">
                  <label className="block text-xs font-bold text-slate-700">1. Selecciona la Especie</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSpecies('PERRO');
                        if (!DOG_BREEDS.includes(newBreed)) setNewBreed(DOG_BREEDS[0]);
                      }}
                      className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all ${
                        species === 'PERRO' ? 'bg-amber-100 border-amber-500 text-amber-900 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <span className="text-2xl">🐶</span>
                      <span className="text-xs font-black">Perro</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSpecies('GATO');
                        if (!CAT_BREEDS.includes(newBreed)) setNewBreed(CAT_BREEDS[0]);
                      }}
                      className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all ${
                        species === 'GATO' ? 'bg-amber-100 border-amber-500 text-amber-900 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <span className="text-2xl">🐱</span>
                      <span className="text-xs font-black">Gato</span>
                    </button>
                  </div>

                  <Input
                    label="Nombre de la Mascota"
                    required
                    placeholder="Ej. Simón, Lola, Michi..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />

                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      onClick={() => {
                        if (newName.trim()) setFormStep(2);
                      }}
                    >
                      <span>Siguiente: Fotos</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 2: Face & Full Body Photo Uploads with Drawing Placeholders */}
              {formStep === 2 && (
                <div className="space-y-4 animate-in fade-in">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      2. Fotos de la Mascota (Rostro y Cuerpo)
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Puedes subir ambas fotos ahora o dejarlas para más adelante.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Face Photo */}
                    <div className="bg-amber-50/50 border border-amber-200/80 rounded-2xl p-3 flex flex-col items-center gap-2.5">
                      <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wide">
                        Rostro
                      </span>
                      <button
                        type="button"
                        onClick={() => faceInputRef.current?.click()}
                        className="relative w-28 h-28 rounded-2xl overflow-hidden border-2 border-amber-300 bg-amber-50 shadow-sm hover:brightness-95 transition focus:outline-none"
                        title="Subir foto de rostro"
                      >
                        <img
                          src={facePhotoPreview || DEFAULT_PET_FACE_PLACEHOLDER}
                          alt="Vista previa rostro"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <input
                        ref={faceInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'face')}
                        className="hidden"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => faceInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{facePhotoPreview ? 'Cambiar' : 'Subir'}</span>
                        </button>
                        {facePhotoPreview && (
                          <button
                            type="button"
                            onClick={() => setFacePhotoPreview('')}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                            title="Usar placeholder"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Body Photo */}
                    <div className="bg-amber-50/50 border border-amber-200/80 rounded-2xl p-3 flex flex-col items-center gap-2.5">
                      <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wide">
                        Cuerpo
                      </span>
                      <button
                        type="button"
                        onClick={() => bodyInputRef.current?.click()}
                        className="relative w-28 h-28 rounded-2xl overflow-hidden border-2 border-amber-200 bg-amber-50 shadow-sm hover:brightness-95 transition focus:outline-none"
                        title="Subir foto de cuerpo"
                      >
                        <img
                          src={bodyPhotoPreview || DEFAULT_PET_BODY_PLACEHOLDER}
                          alt="Vista previa cuerpo"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <input
                        ref={bodyInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'body')}
                        className="hidden"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => bodyInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{bodyPhotoPreview ? 'Cambiar' : 'Subir'}</span>
                        </button>
                        {bodyPhotoPreview && (
                          <button
                            type="button"
                            onClick={() => setBodyPhotoPreview('')}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                            title="Usar placeholder"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {photoError && (
                    <p className="text-xs font-bold text-rose-600">{photoError}</p>
                  )}

                  <div className="flex justify-between pt-2">
                    <Button type="button" variant="outline" onClick={() => setFormStep(1)}>
                      Atrás
                    </Button>
                    <Button type="button" onClick={() => setFormStep(3)}>
                      <span>Siguiente: Detalles</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 3: Breed, Gender, Birth Date, Age Group & Colors */}
              {formStep === 3 && (
                <div className="space-y-4 animate-in fade-in">
                  <label className="block text-xs font-bold text-slate-700">3. Raza, Género, Edad y Colores</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Raza</label>
                      <select
                        value={newBreed}
                        onChange={(e) => setNewBreed(e.target.value)}
                        className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                      >
                        {!currentBreeds.includes(newBreed) && newBreed && (
                          <option value={newBreed}>{newBreed}</option>
                        )}
                        {currentBreeds.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Género</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'Macho' | 'Hembra' | 'Desconocido')}
                        className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                      >
                        <option value="Macho">Macho</option>
                        <option value="Hembra">Hembra</option>
                        <option value="Desconocido">Desconocido</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Fecha de nacimiento (opcional)
                    </label>
                    <input
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      value={birthDate}
                      onChange={(e) => handleBirthDateChange(e.target.value)}
                      className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                    />
                  </div>

                  <PetAppearanceFields
                    headColor={headColor}
                    onChangeHeadColor={setHeadColor}
                    bodyColor={bodyColor}
                    onChangeBodyColor={setBodyColor}
                    ageGroup={ageGroup}
                    onChangeAgeGroup={setAgeGroup}
                    ageGroupHint={
                      birthDate
                        ? 'Franja sugerida según la fecha de nacimiento (puedes ajustarla manualmente).'
                        : undefined
                    }
                  />

                  <div className="flex justify-between pt-2">
                    <Button type="button" variant="outline" onClick={() => setFormStep(2)}>
                      Atrás
                    </Button>
                    <Button type="button" onClick={() => setFormStep(4)}>
                      <span>Siguiente: Salud y Conducta</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 4: Medication & Aggressive Toggles (with warning badges) */}
              {formStep === 4 && (
                <div className="space-y-4 animate-in fade-in">
                  <label className="block text-xs font-bold text-slate-700">4. Requisitos Médicos y Conducta</label>

                  <Switch
                    checked={takesMeds}
                    onChange={setTakesMeds}
                    label="¿Toma medicamentos diarios?"
                    description="Indicar si requiere tratamiento veterinario constante."
                  />

                  <Switch
                    checked={isAggressive}
                    onChange={setIsAggressive}
                    label="¿Es muy asustadizo / defensivo con extraños?"
                    description="Muestra una alerta visual de precaución para los rescatistas."
                    warningVariant={true}
                  />

                  <Input
                    label="Teléfono de Contacto del Dueño"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />

                  <div className="flex justify-between pt-2">
                    <Button type="button" variant="outline" onClick={() => setFormStep(3)}>
                      Atrás
                    </Button>
                    <Button type="submit" disabled={savingDog}>
                      <Check className="w-4 h-4" />
                      <span>
                        {savingDog
                          ? 'Guardando...'
                          : editingDog
                          ? 'Guardar Cambios'
                          : 'Guardar Mascota'}
                      </span>
                    </Button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Zoomable Pet Photo Lightbox */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col animate-in fade-in">
          {/* Top Bar */}
          <div className="shrink-0 px-4 py-3 flex items-center justify-between text-white border-b border-white/10">
            <div className="min-w-0">
              <h4 className="text-sm font-extrabold truncate">
                {selectedPhoto.dogName} · {selectedPhoto.photoType === 'face' ? 'Rostro' : 'Cuerpo'}
              </h4>
              <p className="text-[11px] text-white/60">
                Toca doble o usa +/- para hacer zoom
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={updatingViewerPhoto}
                onClick={() => viewerPhotoInputRef.current?.click()}
                className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 flex items-center justify-center text-white transition shadow-lg disabled:opacity-50"
                title="Actualizar foto"
                aria-label="Actualizar foto"
              >
                <Camera className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedPhoto(null);
                  setZoomLevel(0);
                  setViewerStatus(null);
                }}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center text-white transition"
                title="Volver a Mis mascotas"
                aria-label="Cerrar vista de foto"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <input
            ref={viewerPhotoInputRef}
            type="file"
            accept="image/*"
            onChange={handleViewerPhotoUpload}
            className="hidden"
          />

          {viewerStatus && (
            <div
              className={`mx-4 mt-3 px-3.5 py-2 rounded-xl text-xs font-bold text-center shrink-0 ${
                viewerStatus.type === 'success'
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                  : 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
              }`}
            >
              {viewerStatus.text}
            </div>
          )}

          {/* Zoomable Viewport */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className={`flex-1 min-h-0 overflow-auto p-4 ${
              zoomLevel === 0 ? 'flex items-center justify-center' : 'flex items-start justify-start'
            }`}
          >
            <img
              src={selectedPhoto.url}
              alt={`${selectedPhoto.dogName} - ${selectedPhoto.photoType === 'face' ? 'Rostro' : 'Cuerpo'}`}
              onDoubleClick={() => setZoomLevel((prev) => (prev === 0 ? 2 : 0))}
              onClick={() => {
                if (zoomLevel === 0) setZoomLevel(1);
              }}
              className={`${ZOOM_CLASSES[zoomLevel]} transition-all duration-200 select-none ${
                zoomLevel === 0 ? 'cursor-zoom-in' : 'cursor-zoom-out m-auto'
              }`}
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Bottom Controls */}
          <div className="shrink-0 px-4 py-3 border-t border-white/10 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={zoomLevel === 0}
              onClick={() => setZoomLevel((prev) => Math.max(0, prev - 1))}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30 flex items-center justify-center text-white transition"
              title="Alejar"
              aria-label="Alejar zoom"
            >
              <ZoomOut className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setZoomLevel(0)}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold tabular-nums transition"
              title="Restablecer zoom"
            >
              {ZOOM_LABELS[zoomLevel]}
            </button>

            <button
              type="button"
              disabled={zoomLevel === ZOOM_CLASSES.length - 1}
              onClick={() => setZoomLevel((prev) => Math.min(ZOOM_CLASSES.length - 1, prev + 1))}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30 flex items-center justify-center text-white transition"
              title="Acercar"
              aria-label="Acercar zoom"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
