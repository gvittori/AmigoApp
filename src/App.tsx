/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  LostDogReport,
  DogProfile,
  UserProfile,
  ReportType,
  normalizeAgeGroup,
  normalizeColorArray,
  DEFAULT_USER_AVATAR,
  DEFAULT_PET_FACE_PLACEHOLDER,
  DEFAULT_PET_BODY_PLACEHOLDER,
} from './types/amigo';
import { LoginScreen } from './components/LoginScreen';
import { AdminPanel } from './components/AdminPanel';
import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';
import { MapView } from './components/MapView';
import { CommunityFeed } from './components/CommunityFeed';
import { CommunityView } from './components/CommunityView';
import { BusinessesView } from './components/BusinessesView';
import { ReportModal } from './components/ReportModal';
import { DogDetailModal } from './components/DogDetailModal';
import { AiRescueAssistant } from './components/AiRescueAssistant';
import { MyPetsView } from './components/MyPetsView';
import { ProfileModal } from './components/ProfileModal';
import { SupportView } from './components/SupportView';
import { supabase, createEphemeralClient, translateAuthError } from './lib/supabaseClient';

const normalizeReportType = (raw: unknown): ReportType => {
  return raw === 'FOUND_PET' ? 'FOUND_PET' : 'MY_PET';
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'map' | 'feed' | 'report' | 'mypets' | 'community' | 'businesses' | 'support' | 'assistant'>('map');

  const [reports, setReports] = useState<LostDogReport[]>([]);
  const [userDogs, setUserDogs] = useState<DogProfile[]>([]);
  const [businesses, setBusinesses] = useState<any[]>([]);

  const [selectedReport, setSelectedReport] = useState<LostDogReport | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportInitialPetId, setReportInitialPetId] = useState<string | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [lastEmail, setLastEmail] = useState('');
  const [lastPassword, setLastPassword] = useState('');
  const recoveryLockRef = React.useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setLoadingSession(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (recoveryLockRef.current) return;
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setCurrentUser(null);
        setUserDogs([]);
        setActiveTab('map');
        setLoadingSession(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const normalizeRole = (rawRole: unknown): UserProfile['role'] => {
    const val = typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : '';
    if (val === 'admin' || val === 'business' || val === 'standard') return val;
    return 'standard';
  };

  const fetchUserProfile = async (userId: string) => {
    try {
      let { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error al leer public.users:', error.message);
      }

      if (!data && (!error || error.code === 'PGRST116')) {
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user) {
          const email = authData.user.email || '';
          const meta = authData.user.user_metadata || {};
          const username = meta.username || email.split('@')[0] || 'Usuario';
          const role = normalizeRole(meta.role);
          const phone = meta.phone || '';
          const neighborhood = meta.neighborhood || 'Montevideo';

          await supabase
            .from('users')
            .upsert({
              id: userId,
              email,
              username,
              role,
              phone,
              neighborhood,
              score: 50,
            }, { onConflict: 'id', ignoreDuplicates: true });

          const { data: refetched } = await supabase
            .from('users')
            .select('*')
            .eq('id', userId)
            .maybeSingle();

          if (refetched) {
            data = refetched;
          }
        }
      }

      if (data) {
        setCurrentUser({
          id: data.id,
          email: data.email,
          username: data.username,
          role: normalizeRole(data.role),
          phone: data.phone || '',
          score: data.score || 50,
          avatarUrl: data.avatar_url || DEFAULT_USER_AVATAR,
          neighborhood: data.neighborhood || '',
        });
      }
      fetchAllData(userId);
    } catch (err) {
      console.error('Error fetching user profile:', err);
    } finally {
      setLoadingSession(false);
    }
  };

  const fetchAllData = async (explicitUserId?: string) => {
    try {
      // Fetch users for admin
      const { data: usersData, error: usersErr } = await supabase.from('users').select('*');
      if (usersErr) {
        console.error('Error fetching users:', usersErr.message);
      }
      if (usersData) {
        const mappedUsers: UserProfile[] = usersData.map((u: any) => ({
          id: u.id,
          email: u.email,
          username: u.username,
          role: normalizeRole(u.role),
          phone: u.phone || '',
          score: u.score ?? 50,
          avatarUrl: u.avatar_url || DEFAULT_USER_AVATAR,
          neighborhood: u.neighborhood || '',
        }));
        setUsers(mappedUsers);
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const fresh = mappedUsers.find((u) => u.id === prev.id);
          return fresh || prev;
        });
      }

      // Fetch only pets belonging to the currently logged-in user
      let activeUserId = explicitUserId ?? currentUser?.id;
      if (!activeUserId) {
        const { data: authData } = await supabase.auth.getUser();
        activeUserId = authData?.user?.id;
      }

      if (activeUserId) {
        const { data: petsData } = await supabase
          .from('pets')
          .select('*')
          .eq('owner_id', activeUserId);
        if (petsData) {
          setUserDogs(petsData.map((p: any) => ({
            id: p.id,
            ownerId: p.owner_id,
            name: p.name,
            species: p.species || 'PERRO',
            breed: p.breed || 'Mestizo',
            birthDate: p.birth_date || null,
            ageGroup: normalizeAgeGroup(p.age_group),
            headColor: normalizeColorArray(p.head_color),
            bodyColor: normalizeColorArray(p.body_color),
            takesMedication: p.takes_medication || false,
            isAggressive: p.is_aggressive || false,
            photoUrl: p.photo_url || DEFAULT_PET_BODY_PLACEHOLDER,
            facePhotoUrl: p.face_photo_url || DEFAULT_PET_FACE_PLACEHOLDER,
            noseprintId: p.noseprint_id,
            gender: p.gender || 'Macho',
          })));
        }
      } else {
        setUserDogs([]);
      }

      // Fetch reports
      const { data: reportsData } = await supabase.from('reports').select('*').order('created_at', { ascending: false });
      if (reportsData) {
        setReports(reportsData.map((r: any) => ({
          id: r.id,
          creatorId: r.creator_id,
          dogId: r.pet_id,
          reportType: normalizeReportType(r.report_type),
          status: r.status,
          species: r.species || 'PERRO',
          ageGroup: normalizeAgeGroup(r.age_group),
          headColor: normalizeColorArray(r.head_color),
          bodyColor: normalizeColorArray(r.body_color),
          facePhotoUrl: r.face_photo_url,
          fullBodyPhotoUrl: r.full_body_photo_url,
          lastKnownLocation: {
            lat: r.lat,
            lng: r.lng,
            neighborhood: r.neighborhood,
            addressText: r.address_text,
            crossStreets: r.cross_streets,
          },
          radiusKm: r.radius_km || 2.0,
          createdAt: r.created_at,
          updatedBy: r.updated_by,
          description: r.description,
          contactPhone: r.contact_phone,
          rewardAmount: r.reward_amount,
          dogName: r.pet_name,
          breed: r.breed,
          takesMedication: r.takes_medication,
          isAggressive: r.is_aggressive,
        })));
      }

      // Fetch businesses
      const { data: bizData } = await supabase.from('businesses').select('*');
      if (bizData) {
        setBusinesses(bizData);
      }
    } catch (err) {
      console.error('Error fetching app data:', err);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setUserDogs([]);
    setActiveTab('map');
    setShowAdminPanel(false);
    setShowProfileModal(false);
  };

  const handleUpdateAvatar = async (avatarUrl: string) => {
    if (!currentUser) return;
    const { error } = await supabase
      .from('users')
      .update({ avatar_url: avatarUrl })
      .eq('id', currentUser.id);

    if (error) {
      throw new Error(error.message);
    }

    await supabase.auth.updateUser({
      data: { avatarUrl },
    });

    setCurrentUser((prev) => (prev ? { ...prev, avatarUrl } : prev));
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, avatarUrl } : u)));
  };

  const handleAddReport = async (newReport: LostDogReport) => {
    try {
      const basePayload = {
        creator_id: currentUser?.id,
        pet_id: newReport.dogId || null,
        status: newReport.status || 'LOST',
        species: newReport.species || 'PERRO',
        age_group: newReport.ageGroup || 'Desconocida',
        head_color: (newReport.headColor || []).slice(0, 2),
        body_color: (newReport.bodyColor || []).slice(0, 2),
        face_photo_url: newReport.facePhotoUrl || newReport.tempFacePhoto || null,
        full_body_photo_url: newReport.fullBodyPhotoUrl || newReport.tempDogPhoto || null,
        lat: newReport.lastKnownLocation.lat,
        lng: newReport.lastKnownLocation.lng,
        neighborhood: newReport.lastKnownLocation.neighborhood,
        address_text: newReport.lastKnownLocation.addressText,
        cross_streets: newReport.lastKnownLocation.crossStreets,
        radius_km: newReport.radiusKm || 2.0,
        description: newReport.description,
        contact_phone: newReport.contactPhone,
        reward_amount: newReport.rewardAmount || 0,
        pet_name: newReport.dogName,
        breed: newReport.breed,
        takes_medication: newReport.takesMedication || false,
        is_aggressive: newReport.isAggressive || false,
        updated_by: currentUser?.username || 'Usuario AMIGO',
      };

      const { data, error } = await supabase
        .from('reports')
        .insert({
          ...basePayload,
          report_type: newReport.reportType,
        })
        .select()
        .single();

      if (error) {
        console.error('Error adding report:', error.message);
      }
      if (data) {
        fetchAllData();
      }
    } catch (err) {
      console.error('Error adding report:', err);
    }
    setShowReportModal(false);
    setReportInitialPetId(null);
    setActiveTab('feed');
  };

  const handleAddDog = async (newDog: DogProfile) => {
    try {
      const { data, error } = await supabase.from('pets').insert({
        owner_id: currentUser?.id,
        name: newDog.name,
        species: newDog.species,
        breed: newDog.breed,
        birth_date: newDog.birthDate || null,
        age_group: newDog.ageGroup || 'Desconocida',
        head_color: (newDog.headColor || []).slice(0, 2),
        body_color: (newDog.bodyColor || []).slice(0, 2),
        takes_medication: newDog.takesMedication,
        is_aggressive: newDog.isAggressive,
        photo_url: newDog.photoUrl,
        face_photo_url: newDog.facePhotoUrl,
        noseprint_id: newDog.noseprintId || null,
        gender: newDog.gender,
      }).select().single();

      if (error) {
        throw new Error(error.message);
      }
      if (data) {
        await fetchAllData(currentUser?.id);
      }
    } catch (err: any) {
      console.error('Error adding pet:', err);
      throw err;
    }
  };

  const handleUpdateDog = async (updatedDog: DogProfile) => {
    const { data, error } = await supabase
      .from('pets')
      .update({
        name: updatedDog.name,
        species: updatedDog.species,
        breed: updatedDog.breed,
        birth_date: updatedDog.birthDate || null,
        age_group: updatedDog.ageGroup || 'Desconocida',
        head_color: (updatedDog.headColor || []).slice(0, 2),
        body_color: (updatedDog.bodyColor || []).slice(0, 2),
        takes_medication: updatedDog.takesMedication,
        is_aggressive: updatedDog.isAggressive,
        photo_url: updatedDog.photoUrl,
        face_photo_url: updatedDog.facePhotoUrl,
        gender: updatedDog.gender,
      })
      .eq('id', updatedDog.id)
      .select('id');

    if (error) {
      throw new Error(`Error al actualizar mascota: ${error.message}`);
    }
    if (!data || data.length === 0) {
      throw new Error('No se pudo actualizar la mascota en la base de datos.');
    }

    await fetchAllData(currentUser?.id);
  };

  const handleUpdateDogPhoto = async (dogId: string, photoType: 'face' | 'body', photoUrl: string) => {
    const column = photoType === 'face' ? 'face_photo_url' : 'photo_url';
    const { data, error } = await supabase
      .from('pets')
      .update({ [column]: photoUrl })
      .eq('id', dogId)
      .select('id');

    if (error) {
      throw new Error(`Error al actualizar la foto: ${error.message}`);
    }

    if (!data || data.length === 0) {
      throw new Error('No se pudo actualizar la foto en Supabase (verifica permisos UPDATE en pets).');
    }

    setUserDogs((prev) =>
      prev.map((d) =>
        d.id === dogId
          ? {
              ...d,
              facePhotoUrl: photoType === 'face' ? photoUrl : d.facePhotoUrl,
              photoUrl: photoType === 'body' ? photoUrl : d.photoUrl,
            }
          : d
      )
    );
    await fetchAllData(currentUser?.id);
  };

  const handleUpdateUser = async (updated: UserProfile) => {
    const { data: updatedRows, error } = await supabase
      .from('users')
      .update({
        username: updated.username,
        email: updated.email,
        role: updated.role,
        phone: updated.phone,
        neighborhood: updated.neighborhood,
        score: updated.score,
      })
      .eq('id', updated.id)
      .select('id');

    if (error) {
      throw new Error(`Error al actualizar en Supabase: ${error.message}`);
    }

    if (!updatedRows || updatedRows.length === 0) {
      throw new Error(
        'Supabase bloqueó la actualización (0 filas modificadas). Falta una política RLS de UPDATE para administradores en la tabla users.'
      );
    }

    if (updated.role === 'business') {
      const { data: existingBiz } = await supabase
        .from('businesses')
        .select('id')
        .eq('owner_id', updated.id)
        .maybeSingle();

      if (existingBiz) {
        await supabase
          .from('businesses')
          .update({
            name: updated.username,
            phone: updated.phone,
            neighborhood: updated.neighborhood,
            address: updated.neighborhood,
          })
          .eq('owner_id', updated.id);
      } else {
        await supabase.from('businesses').insert({
          owner_id: updated.id,
          name: updated.username,
          category: 'Veterinaria',
          address: updated.neighborhood || 'Montevideo',
          neighborhood: updated.neighborhood || 'Montevideo',
          phone: updated.phone || '',
          approved: true,
        });
      }
    }

    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    if (currentUser?.id === updated.id) {
      setCurrentUser(updated);
    }
    await fetchAllData();
  };

  const handleDeleteUser = async (userId: string) => {
    if (currentUser?.id === userId) {
      throw new Error('No puedes eliminar el usuario con el que tienes sesión iniciada.');
    }

    // Delete dependent records first in case foreign keys do not cascade
    const { error: bizErr } = await supabase.from('businesses').delete().eq('owner_id', userId);
    if (bizErr) console.warn('Aviso al eliminar negocios del usuario:', bizErr.message);

    const { error: sightErr } = await supabase.from('sightings').delete().eq('reporter_id', userId);
    if (sightErr) console.warn('Aviso al eliminar avistamientos del usuario:', sightErr.message);

    const { error: repErr } = await supabase.from('reports').delete().eq('creator_id', userId);
    if (repErr) console.warn('Aviso al eliminar reportes del usuario:', repErr.message);

    const { error: petErr } = await supabase.from('pets').delete().eq('owner_id', userId);
    if (petErr) console.warn('Aviso al eliminar mascotas del usuario:', petErr.message);

    const { data: deletedRows, error } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)
      .select('id');

    if (error) {
      throw new Error(`Error al eliminar en Supabase: ${error.message}`);
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error('No se eliminó el registro en Supabase (verifica permisos DELETE / políticas RLS en la tabla users).');
    }

    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setBusinesses((prev) => prev.filter((b) => b.owner_id !== userId));
    await fetchAllData();
  };

  const handleDeleteBusiness = async (bizId: string) => {
    const { data: deletedRows, error } = await supabase
      .from('businesses')
      .delete()
      .eq('id', bizId)
      .select('id');

    if (error) {
      throw new Error(`Error al eliminar negocio en Supabase: ${error.message}`);
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error('No se eliminó el negocio en Supabase (verifica permisos DELETE / políticas RLS en businesses).');
    }

    setBusinesses((prev) => prev.filter((b) => b.id !== bizId));
    await fetchAllData();
  };

  const handleCreateUser = async (newUser: UserProfile) => {
    const tempClient = createEphemeralClient();
    const { data: authData, error: authError } = await tempClient.auth.signUp({
      email: newUser.email,
      password: newUser.password || 'Password123!',
      options: {
        data: {
          username: newUser.username,
          role: newUser.role,
          phone: newUser.phone,
          neighborhood: newUser.neighborhood,
        },
      },
    });

    if (authError) {
      throw new Error(translateAuthError(authError.message));
    }

    if (authData.user) {
      await supabase
        .from('users')
        .upsert(
          {
            id: authData.user.id,
            email: newUser.email,
            username: newUser.username,
            role: newUser.role,
            phone: newUser.phone,
            neighborhood: newUser.neighborhood,
            score: newUser.score,
          },
          { onConflict: 'id' }
        );

      if (newUser.role === 'business') {
        await supabase.from('businesses').insert({
          owner_id: authData.user.id,
          name: newUser.username,
          category: 'Veterinaria',
          address: newUser.neighborhood,
          neighborhood: newUser.neighborhood,
          phone: newUser.phone,
          approved: true,
        });
      }
    }

    await fetchAllData();
  };

  if (loadingSession) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-amber-800 font-extrabold text-sm animate-pulse">Cargando red AMIGO...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        initialEmail={lastEmail}
        initialPassword={lastPassword}
        onRecoveryLock={(locked) => {
          recoveryLockRef.current = locked;
        }}
        onLoginSuccess={(profile, emailEntered, passwordEntered) => {
          if (emailEntered !== undefined) setLastEmail(emailEntered);
          if (passwordEntered !== undefined) setLastPassword(passwordEntered);
          recoveryLockRef.current = false;
          setActiveTab('map');
          setShowAdminPanel(false);
          setShowProfileModal(false);
          setShowReportModal(false);
          setSelectedReport(null);
          setUserDogs([]);
          setCurrentUser(profile);
          fetchAllData(profile.id);
        }}
      />
    );
  }

  return (
    <div
      className={`${
        activeTab === 'map' ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      } bg-amber-50/40 text-slate-900 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] antialiased selection:bg-amber-500 selection:text-white overflow-x-hidden`}
    >
      <Navbar
        currentUser={currentUser}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenAdminPanel={() => setShowAdminPanel(true)}
        onLogout={handleLogout}
      />

      <main
        className={
          activeTab === 'map'
            ? 'flex-1 min-h-0 w-full pb-16 overflow-hidden flex flex-col'
            : 'flex-1 w-full pb-20 md:pb-6 overflow-x-hidden'
        }
      >
        {activeTab === 'map' && (
          <MapView
            reports={reports}
            currentUser={currentUser}
            onSelectReport={(report) => setSelectedReport(report)}
            onOpenReportModal={() => setShowReportModal(true)}
          />
        )}

        {activeTab === 'feed' && (
          <CommunityFeed
            reports={reports}
            currentUser={currentUser}
            onSelectReport={(report) => setSelectedReport(report)}
            onOpenReportModal={() => setShowReportModal(true)}
          />
        )}

        {activeTab === 'mypets' && (
          <MyPetsView
            currentUser={currentUser}
            userDogs={userDogs.filter((d) => d.ownerId === currentUser.id)}
            onAddDog={handleAddDog}
            onUpdateDog={handleUpdateDog}
            onUpdateDogPhoto={handleUpdateDogPhoto}
            onReportLostPet={(dog) => {
              setReportInitialPetId(dog.id);
              setShowReportModal(true);
            }}
          />
        )}

        {activeTab === 'community' && (
          <CommunityView
            currentUser={currentUser}
            users={users}
            businesses={businesses}
          />
        )}

        {activeTab === 'businesses' && (
          <BusinessesView />
        )}

        {activeTab === 'support' && (
          <SupportView currentUser={currentUser} />
        )}

        {activeTab === 'assistant' && (
          <AiRescueAssistant />
        )}
      </main>

      {showReportModal && (
        <ReportModal
          onClose={() => {
            setShowReportModal(false);
            setReportInitialPetId(null);
          }}
          onSubmit={handleAddReport}
          userDogs={userDogs.filter((d) => d.ownerId === currentUser.id)}
          existingReports={reports}
          currentUser={currentUser}
          initialPetId={reportInitialPetId}
        />
      )}

      {selectedReport && (
        <DogDetailModal
          report={selectedReport}
          allReports={reports}
          onSelectReport={(r) => setSelectedReport(r)}
          onClose={() => setSelectedReport(null)}
          currentUser={currentUser}
          onUpdateReportStatus={(id, status) => {
            setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
            fetchAllData();
          }}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          currentUser={currentUser}
          onUpdateAvatar={handleUpdateAvatar}
          onGoToMyPets={() => setActiveTab('mypets')}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {showAdminPanel && currentUser.role === 'admin' && (
        <AdminPanel
          users={users}
          businesses={businesses}
          onUpdateUser={handleUpdateUser}
          onDeleteUser={handleDeleteUser}
          onDeleteBusiness={handleDeleteBusiness}
          onCreateUser={handleCreateUser}
          onApproveBusiness={async (bizId) => {
            await supabase.from('businesses').update({ approved: true }).eq('id', bizId);
            await fetchAllData();
          }}
          onClose={() => setShowAdminPanel(false)}
        />
      )}

      <BottomNav
        activeTab={activeTab}
        setActiveTab={(tab) => {
          if (tab === 'report') {
            setShowReportModal(true);
          } else {
            setActiveTab(tab);
          }
        }}
      />
    </div>
  );
}
