import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CommunityPost,
  CommunityPostAuthor,
  CommunityPostComment,
  CommunityPostType,
  DEFAULT_USER_AVATAR,
  UserProfile,
  UserRole,
  formatRelativeTime,
} from '../types/amigo';
import { supabase } from '../lib/supabaseClient';
import {
  Heart,
  MessageCircle,
  Megaphone,
  Pin,
  Send,
  ShieldCheck,
  Store,
  User as UserIcon,
  X,
  Loader2,
} from 'lucide-react';

interface CommunityViewProps {
  currentUser: UserProfile;
  users?: UserProfile[];
  businesses?: any[];
}

const MAX_POST_LENGTH = 500;
const MAX_COMMENT_LENGTH = 300;
const COMMUNITY_REFRESH_COOLDOWN_MS = 60_000;

const normalizeUserRole = (raw: unknown): UserRole => {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'admin' || val === 'business' || val === 'standard') return val;
  return 'standard';
};

export const CommunityView: React.FC<CommunityViewProps> = ({
  currentUser,
  users = [],
  businesses = [],
}) => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'NEWS' | 'POST'>('ALL');

  const lastLoadedAtRef = useRef<number>(0);
  const isFetchingRef = useRef<boolean>(false);
  const latestUsersRef = useRef<UserProfile[]>(users);
  const latestBusinessesRef = useRef<any[]>(businesses);
  const latestCurrentUserRef = useRef<UserProfile>(currentUser);
  latestUsersRef.current = users;
  latestBusinessesRef.current = businesses;
  latestCurrentUserRef.current = currentUser;

  // Author directory synced from public.users & businesses
  const [authorMap, setAuthorMap] = useState<Record<string, CommunityPostAuthor>>({});

  // Column detection ('author_id' vs 'user_id')
  const [postAuthorCol, setPostAuthorCol] = useState<'author_id' | 'user_id'>('author_id');
  const [commentAuthorCol, setCommentAuthorCol] = useState<'author_id' | 'user_id'>('author_id');

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [newPostType, setNewPostType] = useState<CommunityPostType>('POST');
  const [newTitle, setNewTitle] = useState('');
  const [newPinned, setNewPinned] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postError, setPostError] = useState('');

  // Likes in-flight tracking + feedback
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState('');

  // Comments modal state
  const [activeCommentPost, setActiveCommentPost] = useState<CommunityPost | null>(null);
  const [comments, setComments] = useState<CommunityPostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [newCommentText, setNewCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const businessByOwnerId = useMemo(() => {
    const map: Record<string, string> = {};
    businesses.forEach((b: any) => {
      if (b?.owner_id && b?.name) {
        map[b.owner_id] = b.name;
      }
    });
    return map;
  }, [businesses]);

  const buildAuthorMap = useCallback(
    (rawUsers: any[], rawBusinesses: any[] = []): Record<string, CommunityPostAuthor> => {
      const currentUsers = latestUsersRef.current;
      const currentBiz = latestBusinessesRef.current;
      const activeUser = latestCurrentUserRef.current;

      const bizMap: Record<string, string> = {};
      currentBiz.forEach((b: any) => {
        if (b?.owner_id && b?.name) {
          bizMap[b.owner_id] = b.name;
        }
      });
      rawBusinesses.forEach((b: any) => {
        if (b?.owner_id && b?.name) {
          bizMap[b.owner_id] = b.name;
        }
      });

      const nextMap: Record<string, CommunityPostAuthor> = {};
      currentUsers.forEach((u) => {
        nextMap[u.id] = {
          id: u.id,
          username: u.username,
          avatarUrl: u.avatarUrl || DEFAULT_USER_AVATAR,
          role: u.role,
          neighborhood: u.neighborhood,
          businessName: bizMap[u.id],
        };
      });

      rawUsers.forEach((u: any) => {
        if (!u?.id) return;
        nextMap[u.id] = {
          id: u.id,
          username: u.username || 'Vecino AMIGO',
          avatarUrl: u.avatar_url || DEFAULT_USER_AVATAR,
          role: normalizeUserRole(u.role),
          neighborhood: u.neighborhood || '',
          businessName: bizMap[u.id],
        };
      });

      nextMap[activeUser.id] = {
        id: activeUser.id,
        username: activeUser.username,
        avatarUrl: activeUser.avatarUrl || DEFAULT_USER_AVATAR,
        role: activeUser.role,
        neighborhood: activeUser.neighborhood,
        businessName: bizMap[activeUser.id],
      };

      return nextMap;
    },
    []
  );

  const sortPosts = useCallback((list: CommunityPost[]): CommunityPost[] => {
    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, []);

  const fetchCommunityData = useCallback(async () => {
    if (isFetchingRef.current) return;

    const now = Date.now();
    if (
      lastLoadedAtRef.current > 0 &&
      now - lastLoadedAtRef.current < COMMUNITY_REFRESH_COOLDOWN_MS
    ) {
      return;
    }

    isFetchingRef.current = true;
    lastLoadedAtRef.current = now;
    setLoadingPosts(true);
    setLoadError('');

    try {
      const activeUserId = latestCurrentUserRef.current.id;
      const [postsRes, likesRes, usersRes, bizRes] = await Promise.all([
        supabase
          .from('community_posts')
          .select('*')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('community_post_likes')
          .select('post_id')
          .eq('user_id', activeUserId),
        supabase
          .from('users')
          .select('id, username, avatar_url, role, neighborhood'),
        supabase.from('businesses').select('owner_id, name'),
      ]);

      if (postsRes.error) {
        const msg = postsRes.error.message || '';
        if (postsRes.error.code === '42501' || msg.toLowerCase().includes('permission denied')) {
          setLoadError(
            'Faltan permisos (GRANT / RLS) en Supabase para leer la tabla community_posts.'
          );
        } else {
          setLoadError(`No se pudieron cargar las publicaciones: ${msg}`);
        }
        return;
      }

      const nextAuthors = buildAuthorMap(usersRes.data || [], bizRes.data || []);
      setAuthorMap(nextAuthors);

      const likedPostIds = new Set<string>(
        (likesRes.data || []).map((row: any) => row.post_id).filter(Boolean)
      );

      const rawPosts = postsRes.data || [];
      if (rawPosts.length > 0) {
        if ('user_id' in rawPosts[0] && !('author_id' in rawPosts[0])) {
          setPostAuthorCol('user_id');
        } else if ('author_id' in rawPosts[0]) {
          setPostAuthorCol('author_id');
        }
      }

      const mapped: CommunityPost[] = rawPosts.map((p: any) => {
        const authorId = p.author_id || p.user_id || '';
        const typeVal: CommunityPostType =
          String(p.post_type || 'POST').toUpperCase() === 'NEWS' ? 'NEWS' : 'POST';

        return {
          id: p.id,
          authorId,
          postType: typeVal,
          title: p.title || null,
          content: p.content || '',
          isPinned: Boolean(p.is_pinned),
          likesCount: typeof p.likes_count === 'number' ? p.likes_count : 0,
          commentsCount: typeof p.comments_count === 'number' ? p.comments_count : 0,
          likedByMe: likedPostIds.has(p.id),
          createdAt: p.created_at || new Date().toISOString(),
          author: nextAuthors[authorId],
        };
      });

      setPosts(sortPosts(mapped));
    } catch (err) {
      console.error('Error loading community:', err);
      setLoadError('Ocurrió un error al cargar la comunidad.');
    } finally {
      isFetchingRef.current = false;
      setLoadingPosts(false);
    }
  }, [buildAuthorMap, sortPosts]);

  useEffect(() => {
    fetchCommunityData();
  }, [fetchCommunityData]);

  const getAuthorInfo = (postOrComment: { authorId: string; author?: CommunityPostAuthor }): CommunityPostAuthor => {
    return (
      postOrComment.author ||
      authorMap[postOrComment.authorId] || {
        id: postOrComment.authorId,
        username: 'Vecino AMIGO',
        avatarUrl: DEFAULT_USER_AVATAR,
        role: 'standard',
      }
    );
  };

  const renderRoleBadge = (author: CommunityPostAuthor) => {
    if (author.role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-900 text-white tracking-wide">
          <ShieldCheck className="w-3 h-3 text-amber-400" />
          <span>ADMIN</span>
        </span>
      );
    }
    if (author.role === 'business') {
      const label = author.businessName
        ? `Negocio (${author.businessName})`
        : author.neighborhood
        ? `Negocio (${author.neighborhood})`
        : 'Negocio';
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200">
          <Store className="w-3 h-3 text-amber-700" />
          <span className="truncate max-w-[160px]">{label}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
        <UserIcon className="w-3 h-3 text-slate-500" />
        <span>ESTÁNDAR</span>
      </span>
    );
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostError('');
    setActionError('');

    const trimmedContent = newContent.trim();
    if (!trimmedContent) {
      setPostError('Escribe un mensaje antes de publicar.');
      return;
    }
    if (trimmedContent.length > MAX_POST_LENGTH) {
      setPostError(`El mensaje no puede superar los ${MAX_POST_LENGTH} caracteres.`);
      return;
    }

    const isAdmin = currentUser.role === 'admin';
    const finalType: CommunityPostType = isAdmin ? newPostType : 'POST';
    const trimmedTitle = isAdmin && finalType === 'NEWS' ? newTitle.trim() : '';
    const finalPinned = isAdmin && finalType === 'NEWS' ? newPinned : false;

    setSubmittingPost(true);
    try {
      const buildPayload = (authorKey: 'author_id' | 'user_id') => ({
        [authorKey]: currentUser.id,
        post_type: finalType,
        title: trimmedTitle || null,
        content: trimmedContent,
        is_pinned: finalPinned,
      });

      let { data, error } = await supabase
        .from('community_posts')
        .insert(buildPayload(postAuthorCol))
        .select('*')
        .single();

      if (
        error &&
        (error.message.toLowerCase().includes('author_id') ||
          error.message.toLowerCase().includes('user_id'))
      ) {
        const altCol: 'author_id' | 'user_id' =
          postAuthorCol === 'author_id' ? 'user_id' : 'author_id';
        const retry = await supabase
          .from('community_posts')
          .insert(buildPayload(altCol))
          .select('*')
          .single();
        if (!retry.error) {
          setPostAuthorCol(altCol);
          data = retry.data;
          error = null;
        }
      }

      if (error || !data) {
        const errMsg = error?.message || '';
        if (error?.code === '42501' || errMsg.toLowerCase().includes('permission denied')) {
          setPostError(
            'Faltan permisos (GRANT / RLS) en Supabase para escribir en community_posts.'
          );
        } else {
          setPostError(errMsg || 'No se pudo publicar tu mensaje. Intenta nuevamente.');
        }
        return;
      }

      const createdAuthor: CommunityPostAuthor = {
        id: currentUser.id,
        username: currentUser.username,
        avatarUrl: currentUser.avatarUrl || DEFAULT_USER_AVATAR,
        role: currentUser.role,
        neighborhood: currentUser.neighborhood,
        businessName: businessByOwnerId[currentUser.id],
      };

      const createdPost: CommunityPost = {
        id: data.id,
        authorId: data.author_id || data.user_id || currentUser.id,
        postType: (String(data.post_type || finalType).toUpperCase() === 'NEWS'
          ? 'NEWS'
          : 'POST') as CommunityPostType,
        title: data.title || null,
        content: data.content || trimmedContent,
        isPinned: Boolean(data.is_pinned),
        likesCount: typeof data.likes_count === 'number' ? data.likes_count : 0,
        commentsCount: typeof data.comments_count === 'number' ? data.comments_count : 0,
        likedByMe: false,
        createdAt: data.created_at || new Date().toISOString(),
        author: createdAuthor,
      };

      setPosts((prev) => sortPosts([createdPost, ...prev]));
      setNewContent('');
      setNewTitle('');
      setNewPostType('POST');
      setNewPinned(false);
      setComposerOpen(false);
    } catch (err: any) {
      setPostError(err?.message || 'Error al publicar en comunidad.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleToggleLike = async (post: CommunityPost) => {
    if (likingIds[post.id]) return;
    setActionError('');

    const willLike = !post.likedByMe;
    const prevCount = post.likesCount;
    const optimisticCount = Math.max(0, prevCount + (willLike ? 1 : -1));

    setLikingIds((prev) => ({ ...prev, [post.id]: true }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, likedByMe: willLike, likesCount: optimisticCount } : p
      )
    );

    try {
      if (willLike) {
        const { error } = await supabase
          .from('community_post_likes')
          .insert({ post_id: post.id, user_id: currentUser.id });

        if (error && error.code !== '23505') {
          throw error;
        }
      } else {
        const { error } = await supabase
          .from('community_post_likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', currentUser.id);

        if (error) {
          throw error;
        }
      }

      // Check whether DB trigger updated likes_count; if not, sync cleanly
      const { data: freshPost } = await supabase
        .from('community_posts')
        .select('likes_count')
        .eq('id', post.id)
        .maybeSingle();

      if (freshPost && typeof freshPost.likes_count === 'number') {
        if (freshPost.likes_count === prevCount) {
          await supabase
            .from('community_posts')
            .update({ likes_count: optimisticCount })
            .eq('id', post.id);
        } else {
          setPosts((prev) =>
            prev.map((p) =>
              p.id === post.id ? { ...p, likesCount: freshPost.likes_count } : p
            )
          );
        }
      }
    } catch (err: any) {
      // Revert optimistic update on failure
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, likedByMe: !willLike, likesCount: prevCount } : p
        )
      );
      setActionError(err?.message || 'No se pudo actualizar el me gusta.');
    } finally {
      setLikingIds((prev) => ({ ...prev, [post.id]: false }));
    }
  };

  const openCommentsModal = async (post: CommunityPost) => {
    setActiveCommentPost(post);
    setComments([]);
    setCommentError('');
    setNewCommentText('');
    setLoadingComments(true);

    try {
      const { data, error } = await supabase
        .from('community_post_comments')
        .select('*')
        .eq('post_id', post.id)
        .order('created_at', { ascending: true });

      if (error) {
        setCommentError('No se pudieron cargar los comentarios.');
        return;
      }

      const rawComments = data || [];
      if (rawComments.length > 0) {
        if ('user_id' in rawComments[0] && !('author_id' in rawComments[0])) {
          setCommentAuthorCol('user_id');
        } else if ('author_id' in rawComments[0]) {
          setCommentAuthorCol('author_id');
        }
      }

      // Fetch any missing authors
      const missingIds = Array.from(
        new Set(
          rawComments
            .map((c: any) => c.author_id || c.user_id)
            .filter((id: string) => id && !authorMap[id])
        )
      );

      let mergedAuthors = authorMap;
      if (missingIds.length > 0) {
        const { data: extraUsers } = await supabase
          .from('users')
          .select('id, username, avatar_url, role, neighborhood')
          .in('id', missingIds);
        if (extraUsers && extraUsers.length > 0) {
          const extraMap: Record<string, CommunityPostAuthor> = { ...authorMap };
          extraUsers.forEach((u: any) => {
            extraMap[u.id] = {
              id: u.id,
              username: u.username || 'Vecino AMIGO',
              avatarUrl: u.avatar_url || DEFAULT_USER_AVATAR,
              role: normalizeUserRole(u.role),
              neighborhood: u.neighborhood || '',
              businessName: businessByOwnerId[u.id],
            };
          });
          mergedAuthors = extraMap;
          setAuthorMap(extraMap);
        }
      }

      const mappedComments: CommunityPostComment[] = rawComments.map((c: any) => {
        const authorId = c.author_id || c.user_id || '';
        return {
          id: c.id,
          postId: c.post_id,
          authorId,
          content: c.content || '',
          createdAt: c.created_at || new Date().toISOString(),
          author: mergedAuthors[authorId],
        };
      });

      setComments(mappedComments);

      if (mappedComments.length !== post.commentsCount) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id ? { ...p, commentsCount: mappedComments.length } : p
          )
        );
        setActiveCommentPost((prev) =>
          prev && prev.id === post.id
            ? { ...prev, commentsCount: mappedComments.length }
            : prev
        );
      }
    } catch (err) {
      console.error('Error loading comments:', err);
      setCommentError('Error al cargar comentarios.');
    } finally {
      setLoadingComments(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommentPost) return;
    setCommentError('');

    const trimmed = newCommentText.trim();
    if (!trimmed) {
      setCommentError('Escribe un comentario antes de enviar.');
      return;
    }
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      setCommentError(`El comentario no puede superar los ${MAX_COMMENT_LENGTH} caracteres.`);
      return;
    }

    setSubmittingComment(true);
    try {
      const buildCommentPayload = (authorKey: 'author_id' | 'user_id') => ({
        post_id: activeCommentPost.id,
        [authorKey]: currentUser.id,
        content: trimmed,
      });

      let { data, error } = await supabase
        .from('community_post_comments')
        .insert(buildCommentPayload(commentAuthorCol))
        .select('*')
        .single();

      if (
        error &&
        (error.message.toLowerCase().includes('author_id') ||
          error.message.toLowerCase().includes('user_id'))
      ) {
        const altCol: 'author_id' | 'user_id' =
          commentAuthorCol === 'author_id' ? 'user_id' : 'author_id';
        const retry = await supabase
          .from('community_post_comments')
          .insert(buildCommentPayload(altCol))
          .select('*')
          .single();
        if (!retry.error) {
          setCommentAuthorCol(altCol);
          data = retry.data;
          error = null;
        }
      }

      if (error || !data) {
        setCommentError(error?.message || 'No se pudo enviar el comentario.');
        return;
      }

      const myAuthor: CommunityPostAuthor = {
        id: currentUser.id,
        username: currentUser.username,
        avatarUrl: currentUser.avatarUrl || DEFAULT_USER_AVATAR,
        role: currentUser.role,
        neighborhood: currentUser.neighborhood,
        businessName: businessByOwnerId[currentUser.id],
      };

      const createdComment: CommunityPostComment = {
        id: data.id,
        postId: activeCommentPost.id,
        authorId: data.author_id || data.user_id || currentUser.id,
        content: data.content || trimmed,
        createdAt: data.created_at || new Date().toISOString(),
        author: myAuthor,
      };

      const nextCount = comments.length + 1;
      setComments((prev) => [...prev, createdComment]);
      setNewCommentText('');

      setPosts((prev) =>
        prev.map((p) =>
          p.id === activeCommentPost.id ? { ...p, commentsCount: nextCount } : p
        )
      );
      setActiveCommentPost((prev) =>
        prev ? { ...prev, commentsCount: nextCount } : prev
      );

      // Sync comments_count on community_posts if no DB trigger updated it
      const { data: freshPost } = await supabase
        .from('community_posts')
        .select('comments_count')
        .eq('id', activeCommentPost.id)
        .maybeSingle();

      if (
        freshPost &&
        typeof freshPost.comments_count === 'number' &&
        freshPost.comments_count < nextCount
      ) {
        await supabase
          .from('community_posts')
          .update({ comments_count: nextCount })
          .eq('id', activeCommentPost.id);
      }
    } catch (err: any) {
      setCommentError(err?.message || 'No se pudo enviar el comentario.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const filteredPosts = useMemo(() => {
    if (filterType === 'ALL') return posts;
    return posts.filter((p) => p.postType === filterType);
  }, [filterType, posts]);

  return (
    <div className="w-full min-h-[calc(100vh-130px)] bg-gradient-to-br from-amber-50/80 via-orange-50/30 to-rose-50/40 pb-28 px-4 py-5 max-w-4xl mx-auto">
      {/* Quick Filters + Icon Refresh + Publicar on the same row */}
      <div className="flex items-center justify-between gap-1.5 mb-4">
        <div className="inline-flex items-center gap-0.5 bg-white/90 p-0.5 rounded-2xl border border-amber-200/80 shadow-sm min-w-0">
          {[
            { id: 'ALL' as const, label: 'Todos' },
            { id: 'NEWS' as const, label: 'Noticias' },
            { id: 'POST' as const, label: 'Comunidad' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition whitespace-nowrap ${
                filterType === tab.id
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setComposerOpen((prev) => !prev);
            setPostError('');
          }}
          className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white text-[11px] sm:text-xs font-extrabold shadow-md hover:shadow-lg active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5 shrink-0" />
          <span>{composerOpen ? 'Cerrar' : 'Publicar'}</span>
        </button>
      </div>

      {/* Inline Post / Admin News Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreatePost}
          className="mb-5 bg-white/95 backdrop-blur-xl border border-amber-200 rounded-3xl p-4 sm:p-5 shadow-lg space-y-3 animate-in fade-in slide-in-from-top-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src={currentUser.avatarUrl || DEFAULT_USER_AVATAR}
                alt={currentUser.username}
                className="w-9 h-9 rounded-full object-cover border-2 border-amber-300"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="text-xs font-black text-slate-900">{currentUser.username}</p>
                <p className="text-[11px] text-slate-500">
                  {newPostType === 'NEWS' ? 'Publicando Noticia Oficial' : 'Mensaje para la comunidad'}
                </p>
              </div>
            </div>

            {currentUser.role === 'admin' && (
              <div className="inline-flex items-center gap-1 bg-amber-50 p-1 rounded-xl border border-amber-200">
                <button
                  type="button"
                  onClick={() => {
                    setNewPostType('POST');
                    setNewPinned(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                    newPostType === 'POST'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Comunidad
                </button>
                <button
                  type="button"
                  onClick={() => setNewPostType('NEWS')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition flex items-center gap-1 ${
                    newPostType === 'NEWS'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <Megaphone className="w-3 h-3" />
                  <span>Noticia</span>
                </button>
              </div>
            )}
          </div>

          {currentUser.role === 'admin' && newPostType === 'NEWS' && (
            <div className="space-y-2.5 pt-1">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                maxLength={100}
                placeholder="Título de la noticia (opcional)"
                className="w-full bg-amber-50/50 border border-amber-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500"
              />
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={newPinned}
                  onChange={(e) => setNewPinned(e.target.checked)}
                  className="w-4 h-4 accent-amber-600 rounded"
                />
                <Pin className="w-3.5 h-3.5 text-amber-600" />
                <span>Fijar arriba en el feed</span>
              </label>
            </div>
          )}

          <div>
            <textarea
              rows={3}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              maxLength={MAX_POST_LENGTH}
              placeholder={
                newPostType === 'NEWS'
                  ? 'Redacta la noticia o comunicado oficial para toda la red AMIGO...'
                  : 'Comparte una novedad, consulta o aviso con los vecinos...'
              }
              className="w-full bg-slate-50 border border-amber-200 rounded-2xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 resize-none"
            />
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[11px] font-semibold text-slate-400">
                {newContent.trim().length}/{MAX_POST_LENGTH} caracteres
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(false);
                    setPostError('');
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingPost || !newContent.trim()}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition flex items-center gap-1.5"
                >
                  {submittingPost ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{submittingPost ? 'Publicando...' : 'Publicar'}</span>
                </button>
              </div>
            </div>
          </div>

          {postError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-semibold">
              {postError}
            </div>
          )}
        </form>
      )}

      {actionError && (
        <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl font-semibold flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="text-rose-700 hover:text-rose-950 font-bold"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loadError && (
        <div className="mb-4 p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl font-semibold flex items-center justify-between gap-2">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={fetchCommunityData}
            disabled={loadingPosts}
            className="px-3 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 disabled:opacity-60 text-rose-900 font-extrabold shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {loadingPosts ? (
        <div className="bg-white/90 border border-amber-200/80 rounded-3xl p-10 text-center shadow-sm">
          <Loader2 className="w-7 h-7 text-amber-600 animate-spin mx-auto mb-2" />
          <p className="text-xs font-bold text-slate-600">Cargando publicaciones...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white/90 border border-amber-200/80 rounded-3xl p-10 text-center shadow-sm">
          <MessageCircle className="w-9 h-9 text-amber-400 mx-auto mb-2" />
          <p className="text-sm font-extrabold text-slate-800">
            No hay publicaciones en esta categoría
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Sé el primero en compartir un mensaje con la comunidad.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredPosts.map((post) => {
            const author = getAuthorInfo(post);
            const isNews = post.postType === 'NEWS';

            return (
              <article
                key={post.id}
                className={`backdrop-blur-xl rounded-3xl p-5 shadow-lg transition ${
                  isNews
                    ? 'bg-gradient-to-br from-amber-50/95 via-white to-orange-50/90 border-2 border-amber-400/90 shadow-amber-500/10'
                    : 'bg-white/95 border border-amber-200/80'
                }`}
              >
                {/* Official News / Pinned Strip */}
                {(isNews || post.isPinned) && (
                  <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-amber-200/70 flex-wrap">
                    <div className="flex items-center gap-2">
                      {isNews && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                          <Megaphone className="w-3 h-3" />
                          <span>Noticia AMIGO</span>
                        </span>
                      )}
                      {post.isPinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                          <Pin className="w-3 h-3 text-amber-700" />
                          <span>Fijado</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Author Header */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={author.avatarUrl || DEFAULT_USER_AVATAR}
                      alt={author.username}
                      className="w-10 h-10 rounded-full object-cover border-2 border-amber-300 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-extrabold text-slate-900 truncate">
                          {author.username}
                        </h4>
                        {renderRoleBadge(author)}
                      </div>
                      {author.neighborhood && (
                        <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          {author.neighborhood}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap shrink-0 pt-0.5">
                    {formatRelativeTime(post.createdAt)}
                  </span>
                </div>

                {/* Optional News Title */}
                {isNews && post.title && (
                  <h3 className="text-base font-black text-slate-900 mb-1.5 leading-snug">
                    {post.title}
                  </h3>
                )}

                {/* Content */}
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mb-4 font-medium whitespace-pre-line break-words">
                  {post.content}
                </p>

                {/* Actions: Likes & Comments */}
                <div className="flex items-center gap-4 pt-3 border-t border-amber-100 text-xs font-bold text-slate-600">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post)}
                    disabled={Boolean(likingIds[post.id])}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl transition active:scale-95 ${
                      post.likedByMe
                        ? 'bg-rose-50 text-rose-600 font-extrabold border border-rose-200'
                        : 'hover:bg-rose-50/70 hover:text-rose-600'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        post.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-rose-500'
                      }`}
                    />
                    <span>{post.likesCount} Me gusta</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCommentsModal(post)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-amber-50 hover:text-amber-700 transition active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4 text-amber-600" />
                    <span>{post.commentsCount} Comentarios</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Comments Modal */}
      {activeCommentPost && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-amber-200 rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[85dvh] flex flex-col shadow-2xl animate-in fade-in slide-in-from-bottom-4 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-amber-100 bg-amber-50/60">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900 truncate">
                  Comentarios ({activeCommentPost.commentsCount})
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  Publicación de {getAuthorInfo(activeCommentPost).username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCommentPost(null)}
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-amber-200 flex items-center justify-center text-slate-600 shrink-0"
                aria-label="Cerrar comentarios"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Post excerpt */}
            <div className="px-5 py-3 bg-amber-50/30 border-b border-amber-100">
              {activeCommentPost.title && (
                <p className="text-xs font-black text-slate-900 mb-0.5">
                  {activeCommentPost.title}
                </p>
              )}
              <p className="text-xs text-slate-600 line-clamp-2">{activeCommentPost.content}</p>
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {loadingComments ? (
                <div className="py-10 text-center">
                  <Loader2 className="w-6 h-6 text-amber-600 animate-spin mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-semibold">Cargando comentarios...</p>
                </div>
              ) : comments.length === 0 ? (
                <div className="py-10 text-center">
                  <MessageCircle className="w-8 h-8 text-amber-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-600">
                    Todavía no hay comentarios
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Sé el primero en responder.
                  </p>
                </div>
              ) : (
                comments.map((comment) => {
                  const cAuthor = getAuthorInfo(comment);
                  return (
                    <div
                      key={comment.id}
                      className="flex items-start gap-2.5 bg-amber-50/50 border border-amber-100 rounded-2xl p-3"
                    >
                      <img
                        src={cAuthor.avatarUrl || DEFAULT_USER_AVATAR}
                        alt={cAuthor.username}
                        className="w-8 h-8 rounded-full object-cover border border-amber-300 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {cAuthor.username}
                            </span>
                            {renderRoleBadge(cAuthor)}
                          </div>
                          <span className="text-[10px] text-slate-400 font-semibold whitespace-nowrap shrink-0">
                            {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-line break-words">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* New Comment Input */}
            <form
              onSubmit={handleSubmitComment}
              className="p-4 border-t border-amber-100 bg-white space-y-2"
            >
              {commentError && (
                <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl">
                  {commentError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  maxLength={MAX_COMMENT_LENGTH}
                  placeholder="Escribe un comentario..."
                  className="flex-1 bg-slate-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={submittingComment || !newCommentText.trim()}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition flex items-center gap-1.5 shrink-0"
                >
                  {submittingComment ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Enviar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
