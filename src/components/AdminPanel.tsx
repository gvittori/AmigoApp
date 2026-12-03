import React, { useState, useMemo } from 'react';
import { UserProfile, UserRole, DEFAULT_USER_AVATAR } from '../types/amigo';
import { Button } from './ui/Button';
import {
  Shield,
  UserPlus,
  Trash2,
  Edit3,
  X,
  ChevronDown,
  ChevronUp,
  Search,
  Building2,
  CheckCircle2,
  Mail,
  Phone,
  MapPin,
  Plus,
  Minus,
} from 'lucide-react';

interface AdminPanelProps {
  users: UserProfile[];
  businesses: any[];
  onUpdateUser: (updatedUser: UserProfile) => Promise<void> | void;
  onDeleteUser: (userId: string) => Promise<void> | void;
  onDeleteBusiness?: (bizId: string) => Promise<void> | void;
  onCreateUser: (newUser: UserProfile) => Promise<void> | void;
  onApproveBusiness: (bizId: string) => void;
  onClose: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  users,
  businesses,
  onUpdateUser,
  onDeleteUser,
  onDeleteBusiness,
  onCreateUser,
  onApproveBusiness,
  onClose,
}) => {
  const scrollBodyRef = React.useRef<HTMLDivElement | null>(null);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteBizId, setConfirmDeleteBizId] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [pointsFilter, setPointsFilter] = useState<string>('all');

  // Accordion open/collapse state for groups
  const [expandedSections, setExpandedSections] = useState<{
    standard: boolean;
    business: boolean;
    admin: boolean;
    pendingBiz: boolean;
  }>({
    standard: true,
    business: true,
    admin: true,
    pendingBiz: true,
  });

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('standard');
  const [neighborhood, setNeighborhood] = useState('Pocitos, Montevideo');
  const [phone, setPhone] = useState('+598 ');

  const handleStartEdit = (user: UserProfile) => {
    setEditingUser(user);
    setFeedback(null);
    setName(user.username);
    setEmail(user.email);
    setPassword(user.password || '');
    setRole(user.role);
    setNeighborhood(user.neighborhood);
    setPhone(user.phone);
    setIsCreating(false);
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCreate = () => {
    setEditingUser(null);
    setFeedback(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('standard');
    setNeighborhood('Montevideo');
    setPhone('+598 ');
    setIsCreating(true);
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim() || !email.trim()) {
      setFeedback({ type: 'error', text: 'Por favor completa el nombre y el correo.' });
      return;
    }

    if (isCreating) {
      if (!password.trim()) {
        setFeedback({ type: 'error', text: 'Por favor ingresa una contraseña para el nuevo usuario.' });
        return;
      }
      const newUser: UserProfile = {
        id: `usr-${Date.now()}`,
        email: email.trim(),
        password: password || 'Password123',
        username: name.trim(),
        role,
        phone,
        score: role === 'admin' ? 1000 : role === 'business' ? 500 : 100,
        avatarUrl:
          role === 'business'
            ? 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=150&auto=format&fit=crop&q=80'
            : DEFAULT_USER_AVATAR,
        neighborhood,
      };
      setSavingUser(true);
      try {
        await onCreateUser(newUser);
        setIsCreating(false);
        setFeedback({ type: 'success', text: `Usuario "${newUser.username}" creado correctamente.` });
      } catch (err: any) {
        setFeedback({ type: 'error', text: err?.message || 'No se pudo crear el usuario.' });
      } finally {
        setSavingUser(false);
      }
    } else if (editingUser) {
      const updated: UserProfile = {
        ...editingUser,
        username: name.trim(),
        email: email.trim(),
        password: password || editingUser.password,
        role,
        neighborhood,
        phone,
      };
      setSavingUser(true);
      try {
        await onUpdateUser(updated);
        setEditingUser(null);
        setFeedback({ type: 'success', text: `Usuario "${updated.username}" actualizado en la base de datos.` });
      } catch (err: any) {
        setFeedback({ type: 'error', text: err?.message || 'No se pudo actualizar el usuario en Supabase.' });
      } finally {
        setSavingUser(false);
      }
    }
  };

  const handleQuickRoleChange = async (user: UserProfile, newRole: UserRole) => {
    if (newRole === user.role) return;
    setFeedback(null);
    try {
      await onUpdateUser({ ...user, role: newRole });
      setFeedback({ type: 'success', text: `Rol de "${user.username}" actualizado.` });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo actualizar el rol en Supabase.' });
    }
  };

  const handleAdjustScore = async (user: UserProfile, delta: number) => {
    const nextScore = Math.max(0, (user.score || 0) + delta);
    try {
      await onUpdateUser({ ...user, score: nextScore });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudieron actualizar los puntos en Supabase.' });
    }
  };

  const handleApproveBiz = (bizId: string, bizName?: string) => {
    onApproveBusiness(bizId);
    setFeedback({
      type: 'success',
      text: bizName ? `Negocio "${bizName}" aprobado.` : 'Negocio aprobado correctamente.',
    });
  };

  const handleConfirmDeleteUser = async (user: UserProfile) => {
    setDeletingId(user.id);
    setFeedback(null);
    try {
      await onDeleteUser(user.id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: `Usuario "${user.username}" eliminado de la base de datos.` });
    } catch (err: any) {
      setConfirmDeleteId(null);
      setFeedback({ type: 'error', text: err?.message || 'No se pudo eliminar el usuario en Supabase.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmDeleteBusiness = async (biz: any) => {
    if (!onDeleteBusiness) return;
    setDeletingId(biz.id);
    setFeedback(null);
    try {
      await onDeleteBusiness(biz.id);
      setConfirmDeleteBizId(null);
      setFeedback({ type: 'success', text: `Negocio "${biz.name}" eliminado de la base de datos.` });
    } catch (err: any) {
      setConfirmDeleteBizId(null);
      setFeedback({ type: 'error', text: err?.message || 'No se pudo eliminar el negocio en Supabase.' });
    } finally {
      setDeletingId(null);
    }
  };

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesRole = roleFilter === 'all' || u.role === roleFilter;

      let matchesPoints = true;
      if (pointsFilter === 'gt100') matchesPoints = u.score >= 100;
      else if (pointsFilter === 'gt300') matchesPoints = u.score >= 300;
      else if (pointsFilter === 'gt500') matchesPoints = u.score >= 500;

      return matchesSearch && matchesRole && matchesPoints;
    });
  }, [users, searchQuery, roleFilter, pointsFilter]);

  const standardUsers = useMemo(() => filteredUsers.filter((u) => u.role === 'standard'), [filteredUsers]);
  const businessUsers = useMemo(() => filteredUsers.filter((u) => u.role === 'business'), [filteredUsers]);
  const adminUsers = useMemo(() => filteredUsers.filter((u) => u.role === 'admin'), [filteredUsers]);
  const pendingBusinesses = useMemo(() => businesses.filter((b) => !b.approved), [businesses]);

  const toggleSection = (section: 'standard' | 'business' | 'admin' | 'pendingBiz') => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const renderUserCard = (u: UserProfile, avatarRingClass: string) => {
    const linkedBiz = u.role === 'business' ? businesses.find((b) => b.owner_id === u.id) : null;

    const statusBadge =
      u.role === 'business' && linkedBiz
        ? linkedBiz.approved
          ? { label: 'Aprobado', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
          : { label: 'Pendiente', classes: 'bg-rose-100 text-rose-800 border-rose-200' }
        : u.role === 'admin'
          ? { label: 'Admin', classes: 'bg-purple-100 text-purple-800 border-purple-200' }
          : u.role === 'business'
            ? { label: 'Negocio', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
            : { label: 'Estándar', classes: 'bg-amber-100 text-amber-800 border-amber-200' };

    return (
      <div
        key={u.id}
        className="w-full bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm space-y-2.5 overflow-hidden"
      >
        {/* Top Row: Avatar + Name (left) & Compact Role/Status Badge (right) */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img
              src={u.avatarUrl || DEFAULT_USER_AVATAR}
              alt={u.username}
              className={`w-9 h-9 rounded-full object-cover border ${avatarRingClass} shrink-0`}
            />
            <span className="text-xs font-extrabold text-slate-900 truncate">{u.username}</span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${statusBadge.classes}`}
          >
            {statusBadge.label}
          </span>
        </div>

        {/* Middle Row: Email + Phone & Neighborhood */}
        <div className="space-y-1 min-w-0 pl-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-mono truncate min-w-0">{u.email}</span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 min-w-0">
            <span className="flex items-center gap-1 truncate max-w-[45%] min-w-0">
              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{u.phone || 'Sin teléfono'}</span>
            </span>
            <span className="flex items-center gap-1 truncate flex-1 min-w-0">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{u.neighborhood || 'Sin barrio'}</span>
            </span>
          </div>
        </div>

        {/* Bottom Action Bar: Score (left) + Quick Actions (right) */}
        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-extrabold text-slate-800 tabular-nums">{u.score} pts</span>
            <button
              type="button"
              onClick={() => handleAdjustScore(u, -10)}
              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition"
              title="Restar 10 puntos"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleAdjustScore(u, 10)}
              className="w-6 h-6 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 flex items-center justify-center transition"
              title="Sumar 10 puntos"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {linkedBiz && !linkedBiz.approved && (
              <button
                type="button"
                onClick={() => handleApproveBiz(linkedBiz.id, linkedBiz.name)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 transition"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Aprobar</span>
              </button>
            )}

            <select
              aria-label={`Cambiar rol de ${u.username}`}
              value={u.role}
              onChange={(e) => handleQuickRoleChange(u, e.target.value as UserRole)}
              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <option value="standard">Estándar</option>
              <option value="business">Negocio</option>
              <option value="admin">Admin</option>
            </select>

            <button
              type="button"
              onClick={() => handleStartEdit(u)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              title="Editar"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            {confirmDeleteId === u.id ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={deletingId === u.id}
                  onClick={() => handleConfirmDeleteUser(u)}
                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold disabled:opacity-50"
                >
                  {deletingId === u.id ? '...' : 'Sí'}
                </button>
                <button
                  type="button"
                  disabled={deletingId === u.id}
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(u.id)}
                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition"
                title="Eliminar"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-amber-200/80 rounded-t-3xl sm:rounded-3xl w-full max-w-4xl h-[92dvh] sm:h-auto sm:max-h-[90dvh] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95">
        {/* Sticky Header with always-visible X button on mobile */}
        <div className="shrink-0 bg-gradient-to-r from-slate-900 to-indigo-950 px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between text-white z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight truncate">Administración</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de administración"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center text-white transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body (vertical only, zero horizontal scroll) */}
        <div ref={scrollBodyRef} className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-5">
          {/* Action Bar & Top controls */}
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
              Usuarios ({filteredUsers.length})
            </h3>
            <Button onClick={handleStartCreate} className="flex items-center gap-1.5 text-xs py-2 px-3.5 shrink-0">
              <UserPlus className="w-4 h-4" />
              <span>Nuevo Usuario</span>
            </Button>
          </div>

          {feedback && (
            <div
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold border flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span className="min-w-0">{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-0.5 rounded-lg hover:bg-black/5 shrink-0"
                aria-label="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Compact Search & 2-Column Filters Toolbar */}
          <div className="space-y-2.5 bg-slate-50/90 p-3 rounded-2xl border border-slate-200/80">
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre o correo..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200/90 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filtrar por rol"
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200/90 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="all">Rol: Todos</option>
                <option value="standard">Estándar</option>
                <option value="business">Negocio</option>
                <option value="admin">Admin</option>
              </select>
              <select
                value={pointsFilter}
                onChange={(e) => setPointsFilter(e.target.value)}
                aria-label="Filtrar por puntos"
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200/90 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="all">Puntos: Todos</option>
                <option value="gt100">100+ pts</option>
                <option value="gt300">300+ pts</option>
                <option value="gt500">500+ pts</option>
              </select>
            </div>
          </div>

          {/* Edit / Create Form */}
          {(isCreating || editingUser) && (
            <form onSubmit={handleSave} noValidate className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-3">
              <h4 className="text-xs font-black text-amber-900 uppercase">
                {isCreating ? 'Crear Nuevo Usuario' : `Editando: ${editingUser?.username}`}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Nombre / Razón Social</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nombre"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Correo</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="correo@ejemplo.com"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
                {isCreating && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Contraseña</label>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Contraseña"
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Rol</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="standard">Estándar</option>
                    <option value="business">Negocio (Veterinaria)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Barrio / Ubicación</label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Teléfono</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
              </div>

              {feedback && feedback.type === 'error' && (
                <div className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-800">
                  {feedback.text}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCreating(false);
                    setEditingUser(null);
                  }}
                  className="text-xs py-1.5"
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={savingUser} className="text-xs py-1.5">
                  {savingUser ? (isCreating ? 'Creando usuario...' : 'Actualizando...') : isCreating ? 'Guardar Nuevo' : 'Actualizar'}
                </Button>
              </div>
            </form>
          )}

          {/* Pending Businesses Approval Section */}
          {pendingBusinesses.length > 0 && (
            <div className="border border-rose-200/80 rounded-2xl overflow-hidden bg-rose-50/40 shadow-sm">
              <button
                type="button"
                onClick={() => toggleSection('pendingBiz')}
                className="w-full px-4 py-3 bg-rose-100/70 hover:bg-rose-100 flex items-center justify-between text-left transition gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 text-rose-700 shrink-0" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-rose-900 truncate">
                    Negocios Pendientes ({pendingBusinesses.length})
                  </span>
                </div>
                {expandedSections.pendingBiz ? (
                  <ChevronUp className="w-4 h-4 text-rose-800 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-rose-800 shrink-0" />
                )}
              </button>

              {expandedSections.pendingBiz && (
                <div className="p-3 space-y-2.5">
                  {pendingBusinesses.map((b) => (
                    <div
                      key={b.id}
                      className="w-full bg-white p-3.5 rounded-2xl border border-rose-200/80 shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <h4 className="text-xs font-extrabold text-slate-900 truncate min-w-0">{b.name}</h4>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200 shrink-0">
                          Pendiente
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 min-w-0 flex-wrap">
                        <p className="text-[11px] text-slate-600 truncate min-w-0 flex-1">
                          {b.address || b.neighborhood || 'Sin dirección'} · {b.phone || 'Sin teléfono'}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            onClick={() => handleApproveBiz(b.id, b.name)}
                            className="text-xs py-1 px-3 bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Aprobar</span>
                          </Button>
                          {onDeleteBusiness && (
                            confirmDeleteBizId === b.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === b.id}
                                  onClick={() => handleConfirmDeleteBusiness(b)}
                                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold disabled:opacity-50"
                                >
                                  {deletingId === b.id ? '...' : 'Sí'}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === b.id}
                                  onClick={() => setConfirmDeleteBizId(null)}
                                  className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBizId(b.id)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition"
                                title="Eliminar negocio"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Stacked User Sections */}
          <div className="space-y-4">
            {/* 1. Standard Users */}
            <div className="border border-amber-200/80 rounded-2xl overflow-hidden bg-amber-50/20 shadow-sm">
              <button
                type="button"
                onClick={() => toggleSection('standard')}
                className="w-full px-4 py-3 bg-amber-50/90 hover:bg-amber-100/70 flex items-center justify-between text-left transition gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900 truncate">
                    Usuarios Estándar ({standardUsers.length})
                  </span>
                </div>
                {expandedSections.standard ? (
                  <ChevronUp className="w-4 h-4 text-amber-800 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-amber-800 shrink-0" />
                )}
              </button>

              {expandedSections.standard && (
                <div className="p-3 space-y-2.5">
                  {standardUsers.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-3">
                      No hay usuarios estándar que coincidan con la búsqueda.
                    </p>
                  ) : (
                    standardUsers.map((u) => renderUserCard(u, 'border-amber-300'))
                  )}
                </div>
              )}
            </div>

            {/* 2. Business Users */}
            <div className="border border-emerald-200/80 rounded-2xl overflow-hidden bg-emerald-50/20 shadow-sm">
              <button
                type="button"
                onClick={() => toggleSection('business')}
                className="w-full px-4 py-3 bg-emerald-50/90 hover:bg-emerald-100/70 flex items-center justify-between text-left transition gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 truncate">
                    Usuarios de Negocio / Veterinarias ({businessUsers.length})
                  </span>
                </div>
                {expandedSections.business ? (
                  <ChevronUp className="w-4 h-4 text-emerald-800 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-emerald-800 shrink-0" />
                )}
              </button>

              {expandedSections.business && (
                <div className="p-3 space-y-2.5">
                  {businessUsers.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-3">
                      No hay usuarios de negocio que coincidan con la búsqueda.
                    </p>
                  ) : (
                    businessUsers.map((u) => renderUserCard(u, 'border-emerald-300'))
                  )}
                </div>
              )}
            </div>

            {/* 3. Admin Users */}
            <div className="border border-purple-200/80 rounded-2xl overflow-hidden bg-purple-50/20 shadow-sm">
              <button
                type="button"
                onClick={() => toggleSection('admin')}
                className="w-full px-4 py-3 bg-purple-50/90 hover:bg-purple-100/70 flex items-center justify-between text-left transition gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0"></span>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-purple-900 truncate">
                    Usuarios de Administrador ({adminUsers.length})
                  </span>
                </div>
                {expandedSections.admin ? (
                  <ChevronUp className="w-4 h-4 text-purple-800 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-purple-800 shrink-0" />
                )}
              </button>

              {expandedSections.admin && (
                <div className="p-3 space-y-2.5">
                  {adminUsers.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-3">
                      No hay usuarios admin que coincidan con la búsqueda.
                    </p>
                  ) : (
                    adminUsers.map((u) => renderUserCard(u, 'border-purple-300'))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
