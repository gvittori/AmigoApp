import React, { useState, useMemo } from 'react';
import { LostDogReport, UserProfile, formatReportDateTime } from '../types/amigo';
import { findMatchesForUserLostReports } from '../lib/petMatching';
import { MapPin, Search, ShieldAlert, Heart, Sparkles } from 'lucide-react';

interface CommunityFeedProps {
  reports: LostDogReport[];
  currentUser?: UserProfile | null;
  onSelectReport: (report: LostDogReport) => void;
  onOpenReportModal: () => void;
}

export const CommunityFeed: React.FC<CommunityFeedProps> = ({
  reports,
  currentUser,
  onSelectReport,
  onOpenReportModal,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LOST' | 'FOUND'>('ALL');
  const [speciesFilter, setSpeciesFilter] = useState<'ALL' | 'PERRO' | 'GATO'>('ALL');

  const userLostMatches = useMemo(
    () => findMatchesForUserLostReports(currentUser?.id, reports),
    [currentUser?.id, reports]
  );

  const matchedFoundIds = useMemo(() => {
    const ids = new Set<string>();
    userLostMatches.forEach((group) => {
      group.matches.forEach((m) => ids.add(m.report.id));
    });
    return ids;
  }, [userLostMatches]);

  // Simulated user location (Montevideo center)
  const userLocation = { lat: -34.9011, lng: -56.1645 };

  const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(1));
  };

  const filtered = reports.filter((r) => {
    if (r.status === 'RESOLVED') return false;

    const matchesSearch =
      (r.dogName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (r.breed?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      r.lastKnownLocation.neighborhood.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.description.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = typeFilter === 'ALL' ? true : r.status === typeFilter;
    const matchesSpecies = speciesFilter === 'ALL' ? true : r.species === speciesFilter;

    return matchesSearch && matchesType && matchesSpecies;
  });

  return (
    <div className="w-full min-h-[calc(100vh-130px)] bg-gradient-to-br from-amber-50/80 via-orange-50/30 to-rose-50/40 pb-28 px-4 py-6 max-w-4xl mx-auto relative overflow-hidden">
      <div className="absolute top-10 left-[-10%] w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-10 right-[-10%] w-80 h-80 rounded-full bg-rose-400/10 blur-3xl pointer-events-none"></div>

      {/* User Lost Pet Match Notice Banner */}
      {userLostMatches.length > 0 && (
        <div className="relative z-10 mb-5 bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-300 rounded-3xl p-4 shadow-md space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-orange-600 shrink-0" />
            <span className="text-xs font-black text-amber-950">
              ¡Posible coincidencia detectada para tu mascota perdida!
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {userLostMatches.map((item) => (
              <button
                key={item.lostReport.id}
                type="button"
                onClick={() => onSelectReport(item.lostReport)}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 border border-orange-300 text-xs font-extrabold text-amber-950 shadow-xs transition"
              >
                {item.lostReport.dogName || 'Tu mascota'}: {item.matches.length}{' '}
                {item.matches.length === 1 ? 'posible coincidencia' : 'posibles coincidencias'} →
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="relative z-10 flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-600" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por raza, barrio (ej. Pocitos, Carrasco)..."
            className="w-full bg-white/90 backdrop-blur-md border border-amber-200 rounded-2xl pl-11 pr-4 py-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 shadow-sm transition-all font-medium"
          />
        </div>

        <button
          onClick={onOpenReportModal}
          className="px-5 py-3 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white font-extrabold text-xs rounded-2xl shadow-lg shadow-orange-500/30 hover:scale-105 active:scale-95 transition-transform flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Reportar</span>
        </button>
      </div>

      {/* Filters: Status (Perdidas / Avistadas) and Species */}
      <div className="relative z-10 flex flex-col gap-2.5 mb-6 bg-white/70 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200/70 shadow-sm">
        {/* Status Filter: Todas, Perdidas, Avistadas */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold text-slate-700 mr-1">Estado:</span>
          <button
            onClick={() => setTypeFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-sm ${
              typeFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            Todas las alertas
          </button>
          <button
            onClick={() => setTypeFilter('LOST')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-sm ${
              typeFilter === 'LOST'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
            }`}
          >
            🚨 Perdidas
          </button>
          <button
            onClick={() => setTypeFilter('FOUND')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-sm ${
              typeFilter === 'FOUND'
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            🎉 Avistadas
          </button>
        </div>

        {/* Species Filter: Todas, Perros, Gatos */}
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-amber-100">
          <span className="text-xs font-extrabold text-slate-700 mr-1">Especie:</span>
          <button
            onClick={() => setSpeciesFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-sm ${
              speciesFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            🐾 Todas
          </button>
          <button
            onClick={() => setSpeciesFilter('PERRO')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-sm ${
              speciesFilter === 'PERRO'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md'
                : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            🐶 Perros
          </button>
          <button
            onClick={() => setSpeciesFilter('GATO')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shadow-sm ${
              speciesFilter === 'GATO'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md'
                : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            🐱 Gatos
          </button>
        </div>
      </div>

      <div className="relative z-10 grid gap-4">
          {filtered.length === 0 ? (
            <div className="text-center py-16 bg-white/80 backdrop-blur-xl rounded-3xl border border-amber-200 shadow-xl">
              <Heart className="w-12 h-12 text-amber-400 mx-auto mb-3 animate-bounce" />
              <p className="text-sm font-extrabold text-slate-700">
                No se encontraron reportes activos
              </p>
            </div>
          ) : (
            filtered.map((report) => {
              const distanceKm = calculateDistanceKm(
                userLocation.lat,
                userLocation.lng,
                report.lastKnownLocation.lat,
                report.lastKnownLocation.lng
              );

              return (
                <div
                  key={report.id}
                  onClick={() => onSelectReport(report)}
                  className="bg-white/90 hover:bg-white backdrop-blur-xl border border-amber-200/80 hover:border-orange-400 rounded-3xl p-5 transition-all cursor-pointer group shadow-lg shadow-amber-500/5 hover:shadow-xl hover:-translate-y-0.5"
                >
                  {(() => {
                    const firstPhoto = report.facePhotoUrl || report.tempFacePhoto || report.photoUrl || report.tempDogPhoto || (report.species === 'GATO' ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400&auto=format&fit=crop&q=80' : 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=400&auto=format&fit=crop&q=80');
                    const secondPhoto = report.fullBodyPhotoUrl || (report.photoUrl && report.photoUrl !== firstPhoto ? report.photoUrl : undefined) || (report.tempDogPhoto && report.tempDogPhoto !== firstPhoto ? report.tempDogPhoto : undefined);
                    const speciesLabel = report.species === 'GATO' ? 'Gato' : 'Perro';
                    const breedLabel = report.breed?.trim();

                    return (
                      <div className="flex flex-col">
                        {/* Top Header: Name + subtle Species · Breed, km distance on right, and "Reportado por X" underneath */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                              <h3 className="text-base sm:text-lg font-black text-slate-900 group-hover:text-orange-600 transition-colors flex items-center gap-1.5 min-w-0">
                                <span className="shrink-0">{report.species === 'GATO' ? '🐱' : '🐶'}</span>
                                <span className="truncate">{report.dogName || 'Mascota'}</span>
                              </h3>
                              <span className="text-xs font-medium text-slate-500 truncate">
                                {speciesLabel}
                                {breedLabel ? ` · ${breedLabel}` : ''}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap mt-1">
                              <span className="text-[11px] text-slate-500 font-medium">
                                Reportado por <strong className="font-semibold text-slate-700">{report.updatedBy}</strong>
                              </span>
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                report.status === 'LOST'
                                  ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                  : 'bg-amber-100 text-amber-800 border border-amber-200'
                              }`}>
                                {report.status === 'LOST' ? 'Perdido' : 'Avistado'}
                              </span>
                            </div>
                          </div>

                          <span className="text-xs font-black text-orange-700 bg-orange-100/80 border border-orange-200 px-2.5 py-1 rounded-xl shrink-0 shadow-sm">
                            📍 {distanceKm} km
                          </span>
                        </div>

                        {/* Photos Row: Side-by-side Rostro & Cuerpo */}
                        {secondPhoto ? (
                          <div className="grid grid-cols-2 gap-2.5 mt-3">
                            <div className="h-28 sm:h-36 w-full rounded-2xl overflow-hidden border-2 border-amber-300 bg-amber-50 shadow-sm relative">
                              <img
                                src={firstPhoto}
                                alt={`${report.dogName || 'Mascota'} - Rostro`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute bottom-1 left-1.5 bg-black/60 backdrop-blur-xs text-[10px] text-white font-extrabold px-2 py-0.5 rounded-md leading-none">
                                Rostro
                              </span>
                            </div>

                            <div className="h-28 sm:h-36 w-full rounded-2xl overflow-hidden border-2 border-amber-200 bg-amber-50 shadow-sm relative">
                              <img
                                src={secondPhoto}
                                alt={`${report.dogName || 'Mascota'} - Cuerpo`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute bottom-1 left-1.5 bg-black/60 backdrop-blur-xs text-[10px] text-white font-extrabold px-2 py-0.5 rounded-md leading-none">
                                Cuerpo
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 h-32 sm:h-40 w-full rounded-2xl overflow-hidden border-2 border-amber-300 bg-amber-50 shadow-sm relative">
                            <img
                              src={firstPhoto}
                              alt={report.dogName || 'Mascota'}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              referrerPolicy="no-referrer"
                            />
                            <span className="absolute bottom-1.5 left-2 bg-black/60 backdrop-blur-xs text-[10px] text-white font-extrabold px-2 py-0.5 rounded-md leading-none">
                              Rostro
                            </span>
                          </div>
                        )}

                        {/* Full-width Location, Description, Badges & Footer */}
                        <div className="w-full mt-3 p-3 rounded-2xl bg-amber-50/80 border border-amber-200/70">
                          <div className="flex items-start gap-2.5 text-xs">
                            <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0 space-y-1.5">
                              {/* Dónde */}
                              <div className="flex items-start gap-2">
                                <span className="font-extrabold text-slate-900 shrink-0 w-16">Dónde:</span>
                                <div className="flex-1 min-w-0">
                                  <span className="font-semibold text-slate-800 break-words">
                                    {report.lastKnownLocation.addressText || report.lastKnownLocation.neighborhood}
                                  </span>
                                  {report.lastKnownLocation.crossStreets && (
                                    <span className="block text-xs text-amber-900 font-semibold mt-0.5 break-words">
                                      {report.lastKnownLocation.crossStreets}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Cuándo */}
                              <div className="flex items-baseline gap-2 pt-1 border-t border-amber-200/50">
                                <span className="font-extrabold text-slate-900 shrink-0 w-16">Cuándo:</span>
                                <span className="font-semibold text-slate-800">
                                  {formatReportDateTime(report.createdAt)}
                                </span>
                              </div>

                              <div className="text-[11px] text-slate-500 font-medium flex flex-wrap items-center gap-2 pt-0.5">
                                <span>Barrio: {report.lastKnownLocation.neighborhood}</span>
                                <span aria-hidden="true" className="text-amber-400">·</span>
                                <span className="font-bold text-amber-800">{report.ageGroup || 'Desconocida'}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {report.description && (
                          <p className="text-xs text-slate-600 mt-3 line-clamp-2 leading-relaxed font-normal break-words">
                            {report.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 mt-3.5">
                          {matchedFoundIds.has(report.id) && (
                            <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-xl bg-orange-500 text-white shadow-sm inline-flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              Posible coincidencia
                            </span>
                          )}
                          {report.headColor?.length > 0 && (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 border border-amber-200">
                              Cabeza: {report.headColor.join(', ')}
                            </span>
                          )}
                          {report.bodyColor?.length > 0 && (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-orange-50 text-orange-900 border border-orange-200">
                              Cuerpo: {report.bodyColor.join(', ')}
                            </span>
                          )}
                          {report.takesMedication && (
                            <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-xl bg-purple-100 text-purple-900 border border-purple-200 shadow-sm">
                              💊 Requiere medicación
                            </span>
                          )}
                          <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-xl bg-rose-100 text-rose-900 border border-rose-200 shadow-sm animate-pulse">
                            🚨 Necesita ayuda / Alerta activa
                          </span>
                        </div>

                        <div className="flex items-center justify-end mt-3.5 pt-3 border-t border-amber-100">
                          <span className="px-3.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl text-xs font-extrabold transition-colors">
                            Ver reporte completo →
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })
          )}
      </div>
    </div>
  );
};
