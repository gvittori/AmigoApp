import React, { useState, useRef } from 'react';
import {
  LostDogReport,
  DogProfile,
  PetSpecies,
  ReportType,
  AgeGroup,
  UserProfile,
  DEFAULT_PET_FACE_PLACEHOLDER,
  DEFAULT_PET_BODY_PLACEHOLDER,
} from '../types/amigo';
import { DOG_BREEDS, CAT_BREEDS } from '../data/mockData';
import {
  X,
  ShieldAlert,
  Camera,
  LocateFixed,
  AlertTriangle,
  CheckCircle2,
  Radio,
  Upload,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { PetAppearanceFields } from './ui/PetAppearanceFields';

interface ReportModalProps {
  onClose: () => void;
  onSubmit: (report: LostDogReport) => void;
  userDogs: DogProfile[];
  existingReports: LostDogReport[];
  currentUser?: UserProfile | null;
  initialPetId?: string | null;
}

const resizePhotoToDataUrl = (file: File, maxSize = 640): Promise<string> => {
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

export const ReportModal: React.FC<ReportModalProps> = ({
  onClose,
  onSubmit,
  userDogs,
  existingReports,
  currentUser,
  initialPetId,
}) => {
  const [reportMode, setReportMode] = useState<'SELECT' | 'FORM'>(initialPetId ? 'FORM' : 'SELECT');
  const [reportType, setReportType] = useState<ReportType>('MY_PET');

  const initialDog =
    (initialPetId ? userDogs.find((d) => d.id === initialPetId) : undefined) || userDogs[0];
  const [species, setSpecies] = useState<PetSpecies>(initialDog?.species || 'PERRO');
  const [selectedDogId, setSelectedDogId] = useState(initialDog?.id || '');
  const [dogName, setDogName] = useState(initialDog?.name || '');
  const [breed, setBreed] = useState(initialDog?.breed || DOG_BREEDS[0]);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(initialDog?.ageGroup || 'Desconocida');
  const [headColor, setHeadColor] = useState<string[]>(initialDog?.headColor || []);
  const [bodyColor, setBodyColor] = useState<string[]>(initialDog?.bodyColor || []);
  const [takesMedication, setTakesMedication] = useState(initialDog?.takesMedication || false);
  const [isAggressive, setIsAggressive] = useState(initialDog?.isAggressive || false);
  const [facePhotoUrl, setFacePhotoUrl] = useState<string>(initialDog?.facePhotoUrl || '');
  const [fullBodyPhotoUrl, setFullBodyPhotoUrl] = useState<string>(initialDog?.photoUrl || '');

  const [neighborhood, setNeighborhood] = useState(currentUser?.neighborhood || 'Pocitos, Montevideo');
  const [addressText, setAddressText] = useState('Rambla República del Perú 1150');
  const [crossStreets, setCrossStreets] = useState('entre Bv. España y Gabriel Pereira');
  const [lat, setLat] = useState(-34.9128);
  const [lng, setLng] = useState(-56.1511);
  const [radiusKm, setRadiusKm] = useState(5.0);
  const [rewardAmount, setRewardAmount] = useState<number>(3500);
  const [description, setDescription] = useState('');
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || '+598 99 419 883');

  const [duplicateWarning, setDuplicateWarning] = useState<boolean>(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);
  const [volunteersCount, setVolunteersCount] = useState(0);
  const [photoError, setPhotoError] = useState('');

  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const bodyInputRef = useRef<HTMLInputElement | null>(null);

  const currentBreeds = species === 'PERRO' ? DOG_BREEDS : CAT_BREEDS;

  const applyPetToForm = (pet: DogProfile) => {
    setSelectedDogId(pet.id);
    setDogName(pet.name);
    setSpecies(pet.species);
    setBreed(pet.breed || (pet.species === 'PERRO' ? DOG_BREEDS[0] : CAT_BREEDS[0]));
    setAgeGroup(pet.ageGroup || 'Desconocida');
    setHeadColor([...(pet.headColor || []).slice(0, 2)]);
    setBodyColor([...(pet.bodyColor || []).slice(0, 2)]);
    setTakesMedication(Boolean(pet.takesMedication));
    setIsAggressive(Boolean(pet.isAggressive));
    setFacePhotoUrl(pet.facePhotoUrl || '');
    setFullBodyPhotoUrl(pet.photoUrl || '');
  };

  const resetForFoundPet = () => {
    setSelectedDogId('');
    setDogName('');
    setSpecies('PERRO');
    setBreed(DOG_BREEDS[0]);
    setAgeGroup('Desconocida');
    setHeadColor([]);
    setBodyColor([]);
    setTakesMedication(false);
    setIsAggressive(false);
    setFacePhotoUrl('');
    setFullBodyPhotoUrl('');
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'face' | 'body'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');

    if (!file.type.startsWith('image/')) {
      setPhotoError('Selecciona un archivo de imagen válido.');
      e.target.value = '';
      return;
    }

    try {
      const dataUrl = await resizePhotoToDataUrl(file);
      if (target === 'face') {
        setFacePhotoUrl(dataUrl);
      } else {
        setFullBodyPhotoUrl(dataUrl);
      }
    } catch (err: any) {
      setPhotoError(err?.message || 'No se pudo procesar la imagen.');
    } finally {
      e.target.value = '';
    }
  };

  // Check for duplicate reports within ~300 meters (approx 0.003 degrees) in the last hour
  const checkDuplicate = (checkLat: number, checkLng: number) => {
    const oneHourAgo = new Date().getTime() - 3600000;
    const isNearby = existingReports.some((r) => {
      if (r.status === 'RESOLVED') return false;
      const createdTime = new Date(r.createdAt).getTime();
      const latDiff = Math.abs(r.lastKnownLocation.lat - checkLat);
      const lngDiff = Math.abs(r.lastKnownLocation.lng - checkLng);
      return latDiff < 0.003 && lngDiff < 0.003 && createdTime > oneHourAgo;
    });
    setDuplicateWarning(isNearby);
  };

  const handleGpsPick = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const newLat = pos.coords.latitude;
          const newLng = pos.coords.longitude;
          setLat(newLat);
          setLng(newLng);
          setNeighborhood('Ubicación GPS Actual (Montevideo)');
          checkDuplicate(newLat, newLng);
        },
        () => {
          checkDuplicate(lat, lng);
        }
      );
    } else {
      checkDuplicate(lat, lng);
    }
  };

  const broadcastAlertToRadius = () => {
    setBroadcasting(true);
    const simulatedVolunteers = Math.floor(25 + Math.random() * 50);
    setVolunteersCount(simulatedVolunteers);

    setTimeout(() => {
      setBroadcasting(false);
      setBroadcastSuccess(true);
    }, 1200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    broadcastAlertToRadius();

    const resolvedFace = facePhotoUrl || (reportType === 'MY_PET' ? DEFAULT_PET_FACE_PLACEHOLDER : undefined);
    const resolvedBody = fullBodyPhotoUrl || (reportType === 'MY_PET' ? DEFAULT_PET_BODY_PLACEHOLDER : undefined);

    const newReport: LostDogReport = {
      id: `rep-${Date.now()}`,
      creatorId: currentUser?.id,
      dogId: reportType === 'MY_PET' && selectedDogId ? selectedDogId : undefined,
      facePhotoUrl: resolvedFace,
      fullBodyPhotoUrl: resolvedBody,
      tempFacePhoto: reportType === 'FOUND_PET' ? resolvedFace : undefined,
      tempDogPhoto: reportType === 'FOUND_PET' ? resolvedBody : undefined,
      reportType,
      status: reportType === 'MY_PET' ? 'LOST' : 'FOUND',
      species,
      ageGroup,
      headColor: headColor.slice(0, 2),
      bodyColor: bodyColor.slice(0, 2),
      lastKnownLocation: {
        lat,
        lng,
        neighborhood,
        addressText,
        crossStreets: crossStreets.trim() ? crossStreets.trim() : undefined,
      },
      radiusKm,
      createdAt: new Date().toISOString(),
      updatedBy: currentUser?.username || 'Usuario AMIGO',
      description,
      contactPhone,
      rewardAmount: reportType === 'MY_PET' ? Number(rewardAmount) : undefined,
      dogName: dogName.trim() ? dogName.trim() : (reportType === 'FOUND_PET' ? 'Mascota avistada' : 'Mascota'),
      breed,
      takesMedication,
      isAggressive,
    };

    setTimeout(() => {
      onSubmit(newReport);
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-amber-200 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 my-8">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-sm">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">
                Centro de Reporte AMIGO UY
              </h3>
              <p className="text-xs text-slate-600">
                Difunde alertas instantáneas de rescate en Montevideo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Broadcasting / Success Overlay */}
        {broadcasting && (
          <div className="p-12 text-center space-y-4 animate-in fade-in">
            <Radio className="w-16 h-16 text-orange-500 mx-auto animate-pulse" />
            <h4 className="text-lg font-black text-slate-900">Transmitiendo Alerta a {radiusKm} km...</h4>
            <p className="text-xs text-slate-600">Enviando notificaciones a voluntarios y refugios cercanos en Montevideo.</p>
          </div>
        )}

        {broadcastSuccess && (
          <div className="p-12 text-center space-y-4 animate-in fade-in">
            <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto" />
            <h4 className="text-xl font-black text-slate-900">¡Alerta Emitida con Éxito!</h4>
            <p className="text-xs font-medium text-slate-700 bg-emerald-50 border border-emerald-200 p-3 rounded-2xl">
              Notificación enviada a <strong>{volunteersCount} voluntarios</strong> en un radio de {radiusKm} km alrededor de {neighborhood}.
            </p>
          </div>
        )}

        {!broadcasting && !broadcastSuccess && reportMode === 'SELECT' && (
          <div className="p-6 space-y-6">
            <div className="text-center">
              <h4 className="text-base font-extrabold text-slate-900">¿Qué tipo de reporte deseas realizar?</h4>
              <p className="text-xs text-slate-500 mt-1">Selecciona una de las dos opciones para comenzar</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setReportType('MY_PET');
                  if (userDogs.length > 0) {
                    applyPetToForm(userDogs[0]);
                  }
                  setReportMode('FORM');
                }}
                className="p-6 rounded-3xl border-2 border-amber-200 hover:border-orange-500 bg-gradient-to-br from-white to-amber-50/50 hover:shadow-xl transition-all text-left flex flex-col justify-between group"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xl mb-4 group-hover:scale-110 transition-transform">
                  🚨
                </div>
                <div>
                  <h5 className="text-sm font-black text-slate-900">Perdí a mi mascota</h5>
                  <p className="text-xs text-slate-500 mt-1">Autocompleta desde tus mascotas registradas o ingresa sus datos.</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReportType('FOUND_PET');
                  resetForFoundPet();
                  setReportMode('FORM');
                }}
                className="p-6 rounded-3xl border-2 border-amber-200 hover:border-orange-500 bg-gradient-to-br from-white to-amber-50/50 hover:shadow-xl transition-all text-left flex flex-col justify-between group"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xl mb-4 group-hover:scale-110 transition-transform">
                  🐾
                </div>
                <div>
                  <h5 className="text-sm font-black text-slate-900">Avisté una mascota</h5>
                  <p className="text-xs text-slate-500 mt-1">Sube una foto rápida y marca la ubicación donde la viste.</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {!broadcasting && !broadcastSuccess && reportMode === 'FORM' && (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75dvh] overflow-y-auto">
            {duplicateWarning && (
              <div className="bg-rose-50 border border-rose-300 p-3.5 rounded-2xl flex items-start gap-3 animate-in fade-in">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-900">
                  <span className="font-extrabold block">Advertencia de Duplicado</span>
                  Ya existe un reporte activo a menos de 300 metros en la última hora. Asegúrate de no duplicar alertas innecesarias.
                </div>
              </div>
            )}

            {/* Registered pet autocomplete selector for MY_PET */}
            {reportType === 'MY_PET' && userDogs.length > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5">
                <label className="block text-xs font-extrabold text-amber-950 mb-1.5">
                  Autocompletar desde Mis Mascotas
                </label>
                <select
                  value={selectedDogId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedDogId(id);
                    const found = userDogs.find((d) => d.id === id);
                    if (found) {
                      applyPetToForm(found);
                    }
                  }}
                  className="w-full bg-white border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                >
                  {userDogs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.species === 'GATO' ? '🐱' : '🐶'} {d.name} ({d.breed} · {d.ageGroup})
                    </option>
                  ))}
                  <option value="">Ingresar datos manualmente</option>
                </select>
                <p className="text-[11px] text-amber-800/80 mt-1">
                  Puedes editar cualquiera de los datos antes de publicar.
                </p>
              </div>
            )}

            {/* Species Selector */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSpecies('PERRO');
                  if (!DOG_BREEDS.includes(breed)) setBreed(DOG_BREEDS[0]);
                }}
                className={`py-2 text-xs font-black rounded-xl border transition-all ${
                  species === 'PERRO' ? 'bg-amber-100 border-amber-400 text-amber-900 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                🐶 Perro
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpecies('GATO');
                  if (!CAT_BREEDS.includes(breed)) setBreed(CAT_BREEDS[0]);
                }}
                className={`py-2 text-xs font-black rounded-xl border transition-all ${
                  species === 'GATO' ? 'bg-amber-100 border-amber-400 text-amber-900 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                🐱 Gato
              </button>
            </div>

            {/* Photos (editable for both MY_PET and FOUND_PET) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Fotos de la mascota (Rostro y Cuerpo)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => faceInputRef.current?.click()}
                  className="border-2 border-dashed border-amber-300 rounded-2xl p-2.5 text-center bg-amber-50/40 hover:bg-amber-50 transition-colors flex flex-col items-center gap-1.5"
                >
                  {facePhotoUrl ? (
                    <img
                      src={facePhotoUrl}
                      alt="Rostro"
                      className="w-16 h-16 rounded-xl object-cover border border-amber-300"
                    />
                  ) : (
                    <Camera className="w-7 h-7 text-amber-600 my-2" />
                  )}
                  <span className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1">
                    <Upload className="w-3 h-3 text-amber-700" />
                    {facePhotoUrl ? 'Cambiar rostro' : 'Foto de rostro'}
                  </span>
                </button>
                <input
                  ref={faceInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoUpload(e, 'face')}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => bodyInputRef.current?.click()}
                  className="border-2 border-dashed border-amber-300 rounded-2xl p-2.5 text-center bg-amber-50/40 hover:bg-amber-50 transition-colors flex flex-col items-center gap-1.5"
                >
                  {fullBodyPhotoUrl ? (
                    <img
                      src={fullBodyPhotoUrl}
                      alt="Cuerpo"
                      className="w-16 h-16 rounded-xl object-cover border border-amber-300"
                    />
                  ) : (
                    <Camera className="w-7 h-7 text-amber-600 my-2" />
                  )}
                  <span className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1">
                    <Upload className="w-3 h-3 text-amber-700" />
                    {fullBodyPhotoUrl ? 'Cambiar cuerpo' : 'Foto de cuerpo'}
                  </span>
                </button>
                <input
                  ref={bodyInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoUpload(e, 'body')}
                  className="hidden"
                />
              </div>
              {photoError && <p className="text-xs font-bold text-rose-600 mt-1">{photoError}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={reportType === 'MY_PET' ? 'Nombre de la Mascota' : 'Nombre o apodo (opcional)'}
                required={reportType === 'MY_PET'}
                value={dogName}
                onChange={(e) => setDogName(e.target.value)}
                placeholder={reportType === 'FOUND_PET' ? 'Ej. Sin collar / Desconocido' : 'Ej. Simón'}
              />
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Raza (estimada)</label>
                <select
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                >
                  {!currentBreeds.includes(breed) && breed && (
                    <option value={breed}>{breed}</option>
                  )}
                  {currentBreeds.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Structured Age Group & Color Chips */}
            <div className="bg-amber-50/40 border border-amber-200/70 rounded-2xl p-4">
              <PetAppearanceFields
                headColor={headColor}
                onChangeHeadColor={setHeadColor}
                bodyColor={bodyColor}
                onChangeBodyColor={setBodyColor}
                ageGroup={ageGroup}
                onChangeAgeGroup={setAgeGroup}
              />
            </div>

            {/* Neighborhood / Street address with GPS location picker button */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative">
                <Input
                  label="Barrio (Montevideo)"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleGpsPick}
                  className="w-full h-12 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-2xl text-xs font-black flex items-center justify-center gap-2 transition-colors border border-amber-300 shadow-sm"
                >
                  <LocateFixed className="w-4 h-4 text-amber-700" />
                  <span>Usar GPS Actual</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dirección (Calle y número o intersección)</label>
                <input
                  type="text"
                  required
                  value={addressText}
                  onChange={(e) => setAddressText(e.target.value)}
                  placeholder="Ej. Rambla República del Perú 1150"
                  className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Entre calles (Calles transversales)</label>
                <input
                  type="text"
                  value={crossStreets}
                  onChange={(e) => setCrossStreets(e.target.value)}
                  placeholder="Ej. entre Bv. España y Gabriel Pereira"
                  className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Radio de notificación ({radiusKm} km)
                </label>
                <input
                  type="range"
                  min="1"
                  max="15"
                  step="1"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="w-full accent-amber-600 bg-slate-100 mt-2"
                />
              </div>
              {reportType === 'MY_PET' && (
                <Input
                  label="Recompensa (UYU)"
                  type="number"
                  value={rewardAmount}
                  onChange={(e) => setRewardAmount(Number(e.target.value))}
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Detalles adicionales (conducta, collar, notas)
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Muy asustadizo, lleva collar rojo con chapita..."
                className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
              ></textarea>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={takesMedication}
                  onChange={(e) => setTakesMedication(e.target.checked)}
                  className="w-4 h-4 rounded bg-slate-50 border-amber-300 text-amber-600"
                />
                <span className="text-xs font-bold text-slate-700">Requiere medicamento diario</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAggressive}
                  onChange={(e) => setIsAggressive(e.target.checked)}
                  className="w-4 h-4 rounded bg-slate-50 border-rose-300 text-rose-600"
                />
                <span className="text-xs font-bold text-slate-700">Asustadizo / Precaución</span>
              </label>
            </div>

            <Input
              label="Teléfono de contacto"
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />

            <div className="pt-2 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportMode('SELECT')}
              >
                Atrás
              </Button>
              <Button fullWidth type="submit">
                <ShieldAlert className="w-4 h-4" />
                <span>Emitir Alerta a {radiusKm} km</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
