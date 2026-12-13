import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Building2,
  CheckCircle2,
  Flag,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ThumbsUp,
  UserPlus,
  UserCheck,
  Wrench,
  FileText,
} from 'lucide-react';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../data/maharashtra36Districts';
import { apiFetch } from '../lib/apiClient';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import type { CatalogPart, NetworkPost, NetworkPostType } from '../types/indiq';

interface IndiqNetworkViewProps {
  onOpenPart?: (part: CatalogPart) => void;
  onOpenRfq?: (part?: CatalogPart) => void;
  onNavigateAuth?: () => void;
}

const POST_TYPE_LABELS: Record<NetworkPostType, string> = {
  rfq_request: 'RFQ Discussion',
  breakdown_help: 'Breakdown Help',
  product_launch: 'Product Launch',
  capacity_available: 'Capacity / Surplus',
  update: 'Industry Update',
};

const FEED_TABS = [
  { id: 'latest', label: 'Latest' },
  { id: 'following', label: 'Following' },
  { id: 'rfq_request', label: 'RFQ Discussions' },
  { id: 'breakdown_help', label: 'Breakdown Help' },
  { id: 'product_launch', label: 'Product Launches' },
  { id: 'capacity_available', label: 'Capacity & Surplus' },
] as const;

type FeedTabId = (typeof FEED_TABS)[number]['id'];

const FOLLOW_STORAGE_KEY = 'indiq_network_followed_orgs_v2';
const BOOKMARK_STORAGE_KEY = 'indiq_network_bookmarked_posts_v2';

export function IndiqNetworkView({
  onOpenPart,
  onOpenRfq,
  onNavigateAuth,
}: IndiqNetworkViewProps) {
  const { user, profile, isAdmin, catalogParts, notify } = useIndiq();
  const { isDemoMode, activeDemoAccount } = useDemo();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<FeedTabId>('latest');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(10);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer form state
  const [postType, setPostType] = useState<NetworkPostType>('rfq_request');
  const [district, setDistrict] = useState<string>(
    profile?.district || activeDemoAccount?.district || 'Ahilyanagar'
  );
  const [industryCategory, setIndustryCategory] = useState<string>('Process Valves & Piping');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [linkedPartId, setLinkedPartId] = useState('');
  const [linkedRfqNumber, setLinkedRfqNumber] = useState('');

  // Comment draft per post
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Followed organizations & bookmarked posts (persisted locally)
  const [followedOrgs, setFollowedOrgs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FOLLOW_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [bookmarkedPostIds, setBookmarkedPostIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const canInteract = Boolean(user || isDemoMode);
  const currentActorId = user?.uid || (activeDemoAccount ? `demo-${activeDemoAccount.roleId}` : 'guest');

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedDistrict !== 'ALL') params.set('district', selectedDistrict);
    if (activeTab !== 'latest' && activeTab !== 'following') params.set('type', activeTab);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    params.set('limit', String(visibleLimit));
    return params.toString();
  }, [selectedDistrict, activeTab, searchQuery, visibleLimit]);

  const postsQuery = useQuery({
    queryKey: ['indiq-network-posts', queryParams, isDemoMode, user?.uid ?? 'guest'],
    queryFn: async (): Promise<{ posts: NetworkPost[]; total: number; hasMore: boolean; sandboxMode: boolean }> => {
      const res = await apiFetch(`/api/network/posts?${queryParams}`);
      if (!res.ok) throw new Error('Unable to load INDIQ Network feed.');
      return res.json();
    },
  });

  const createPostMutation = useMutation({
    mutationFn: async () => {
      const linkedPart = catalogParts.find((p) => p.id === linkedPartId);
      const res = await apiFetch('/api/network/posts', {
        method: 'POST',
        body: JSON.stringify({
          authorName: profile?.displayName || user?.displayName || activeDemoAccount?.displayName || 'Plant Engineer',
          authorOrg: profile?.organizationName || activeDemoAccount?.organizationName || 'Maharashtra Manufacturing Unit',
          authorRole: activeDemoAccount?.workspaceRole || profile?.role || 'buyer',
          postType,
          district,
          industryCategory,
          title,
          body,
          linkedPartId: linkedPart?.id,
          linkedPartSku: linkedPart?.sku,
          linkedPartName: linkedPart?.name,
          linkedRfqNumber: linkedRfqNumber.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish post.');
      return data;
    },
    onSuccess: () => {
      setTitle('');
      setBody('');
      setLinkedPartId('');
      setLinkedRfqNumber('');
      setComposerOpen(false);
      notify('Published update to INDIQ Industrial Network.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['indiq-network-posts'] });
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Unable to publish post.', 'error');
    },
  });

  const toggleLikeMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await apiFetch(`/api/network/posts/${encodeURIComponent(postId)}/like`, {
        method: 'POST',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Sign in or activate Demo Mode to endorse posts.');
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['indiq-network-posts'] });
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Action failed.', 'warning');
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: async ({ postId, commentBody }: { postId: string; commentBody: string }) => {
      const res = await apiFetch(`/api/network/posts/${encodeURIComponent(postId)}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          body: commentBody,
          authorName: profile?.displayName || user?.displayName || activeDemoAccount?.displayName || 'Member',
          authorOrg: profile?.organizationName || activeDemoAccount?.organizationName || 'Industrial Unit',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add clarification.');
      return data;
    },
    onSuccess: (_data, vars) => {
      setCommentDrafts((prev) => ({ ...prev, [vars.postId]: '' }));
      notify('Technical clarification posted.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['indiq-network-posts'] });
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Could not post comment.', 'error');
    },
  });

  const reportPostMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await apiFetch(`/api/network/posts/${encodeURIComponent(postId)}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Flagged by member for industrial relevance review' }),
      });
      if (!res.ok) throw new Error('Unable to flag post.');
      return res.json();
    },
    onSuccess: () => {
      notify('Post reported to moderation queue.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['indiq-network-posts'] });
    },
  });

  const moderatePostMutation = useMutation({
    mutationFn: async ({ postId, status }: { postId: string; status: 'published' | 'removed' }) => {
      const res = await apiFetch(`/api/network/posts/${encodeURIComponent(postId)}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Moderation action requires admin authority.');
      return res.json();
    },
    onSuccess: (_d, vars) => {
      notify(`Post marked ${vars.status}.`, 'success');
      void queryClient.invalidateQueries({ queryKey: ['indiq-network-posts'] });
    },
  });

  const toggleFollowOrg = (orgName: string) => {
    setFollowedOrgs((prev) => {
      const next = prev.includes(orgName)
        ? prev.filter((o) => o !== orgName)
        : [...prev, orgName];
      try {
        localStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleBookmark = (postId: string) => {
    setBookmarkedPostIds((prev) => {
      const next = prev.includes(postId)
        ? prev.filter((id) => id !== postId)
        : [...prev, postId];
      try {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const displayedPosts = useMemo(() => {
    const raw = postsQuery.data?.posts ?? [];
    if (activeTab === 'following') {
      return raw.filter((p) => followedOrgs.includes(p.authorOrg));
    }
    return raw;
  }, [postsQuery.data?.posts, activeTab, followedOrgs]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
            INDIQ Industrial Network
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Maharashtra Plant, Supplier & Procurement Feed
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Focused industrial discussions across all 36 Maharashtra districts — emergency breakdown requests, RFQ clarifications, surplus inventory alerts, and new equipment launches.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {canInteract ? (
            <button
              type="button"
              onClick={() => setComposerOpen((o) => !o)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" />
              {composerOpen ? 'Close Composer' : 'Publish Update'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigateAuth}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950"
            >
              Sign In or Demo to Post
            </button>
          )}
        </div>
      </div>

      {/* Post Composer */}
      {composerOpen && canInteract && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Create Industrial Post
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Post Category
              </label>
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as NetworkPostType)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {Object.entries(POST_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Maharashtra District (All 36)
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
                  <option key={d.districtId} value={d.districtName}>
                    {d.districtName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Department / Sector
              </label>
              <input
                type="text"
                value={industryCategory}
                onChange={(e) => setIndustryCategory(e.target.value)}
                placeholder="e.g. Ash Handling, Rotating Equipment"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-3 space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (e.g. Urgent DN200 Dome Valve Seal Kit required at Hingna MIDC plant)"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Include technical specs, MPN, tolerance, delivery window, or stock availability details..."
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Link Catalog Spare Part (Optional)
              </label>
              <select
                value={linkedPartId}
                onChange={(e) => setLinkedPartId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">No linked part</option>
                {catalogParts.slice(0, 50).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reference RFQ Number (Optional)
              </label>
              <input
                type="text"
                value={linkedRfqNumber}
                onChange={(e) => setLinkedRfqNumber(e.target.value)}
                placeholder="e.g. RFQ-MH-2026-4812"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-md border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={createPostMutation.isPending || title.trim().length < 4 || body.trim().length < 8}
              onClick={() => createPostMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {createPostMutation.isPending ? 'Publishing...' : 'Publish to Network'}
            </button>
          </div>
        </section>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {FEED_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter network feed by district"
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">All 36 Districts</option>
            {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
              <option key={d.districtId} value={d.districtName}>
                {d.districtName}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKUs, valves, districts..."
              className="w-56 rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Main Feed Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {postsQuery.isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/60"
                />
              ))}
            </div>
          ) : displayedPosts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <MessageSquare className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                No matching industrial posts
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try switching to All 36 Districts or publish a new technical sourcing update.
              </p>
            </div>
          ) : (
            displayedPosts.map((post) => {
              const isLiked = (post.likedBy ?? []).includes(currentActorId);
              const isFollowed = followedOrgs.includes(post.authorOrg);
              const isBookmarked = bookmarkedPostIds.includes(post.id);
              const linkedPart = post.linkedPartId
                ? catalogParts.find((p) => p.id === post.linkedPartId)
                : undefined;

              return (
                <article
                  key={post.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  {/* Author Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {post.authorOrg.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {post.authorOrg}
                          </span>
                          {post.isDemo && (
                            <span className="rounded-[4px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                              Demo Post
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {post.authorName} · {post.district} ·{' '}
                          {new Date(post.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-[4px] border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {POST_TYPE_LABELS[post.postType]}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFollowOrg(post.authorOrg)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                          isFollowed
                            ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isFollowed ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3.5 w-3.5" />
                            Follow
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Content */}
                  <h3 className="mt-3.5 text-base font-semibold text-slate-900 dark:text-white leading-snug">
                    {post.title}
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {post.body}
                  </p>

                  {/* Linked Catalog Part or RFQ Action Bar */}
                  {(linkedPart || post.linkedRfqNumber) && (
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        {post.linkedRfqNumber ? (
                          <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                        ) : (
                          <Wrench className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                        )}
                        <span className="font-mono font-semibold">
                          {post.linkedRfqNumber || linkedPart?.sku}
                        </span>
                        {linkedPart && <span className="truncate">{linkedPart.name}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        {linkedPart && onOpenPart && (
                          <button
                            type="button"
                            onClick={() => onOpenPart(linkedPart)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            Inspect Part
                          </button>
                        )}
                        {(post.postType === 'rfq_request' ||
                          post.postType === 'breakdown_help' ||
                          post.linkedRfqNumber) &&
                          onOpenRfq && (
                            <button
                              type="button"
                              onClick={() => onOpenRfq(linkedPart)}
                              className="rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                            >
                              Submit Private Quote
                            </button>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleLikeMutation.mutate(post.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                          isLiked
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        <span className="tabular-nums">{post.likesCount ?? (post.likedBy ?? []).length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          {post.comments.length} Clarifications
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBookmark(post.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                          isBookmarked
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        {isBookmarked ? 'Saved' : 'Save'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {canInteract && (
                        <button
                          type="button"
                          onClick={() => reportPostMutation.mutate(post.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-amber-700 dark:hover:bg-slate-800"
                        >
                          <Flag className="h-3 w-3" />
                          Report
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            moderatePostMutation.mutate({ postId: post.id, status: 'removed' })
                          }
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <ShieldAlert className="h-3 w-3" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Comments / Clarifications Thread */}
                  {expandedComments[post.id] && (
                    <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {post.comments.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No technical clarifications yet. Ask about tolerances, lead time, or drawing specs.
                        </p>
                      ) : (
                        post.comments.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {c.authorName} · {c.authorOrg}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(c.createdAt).toLocaleDateString('en-IN')}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-700 dark:text-slate-300">{c.body}</p>
                          </div>
                        ))
                      )}

                      {canInteract && (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder="Add technical clarification or stock confirmation..."
                            className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            disabled={
                              addCommentMutation.isPending ||
                              !(commentDrafts[post.id] || '').trim()
                            }
                            onClick={() =>
                              addCommentMutation.mutate({
                                postId: post.id,
                                commentBody: (commentDrafts[post.id] || '').trim(),
                              })
                            }
                            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950"
                          >
                            Reply
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}

          {postsQuery.data?.hasMore && (
            <button
              type="button"
              onClick={() => setVisibleLimit((l) => l + 10)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Load More Industrial Updates
            </button>
          )}
        </div>

        {/* Right Context Rail */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              <Building2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              Network Guidelines
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Strictly industrial: spare parts, machinery, RFQs, breakdowns, and MIDC updates.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Keep commercial pricing inside private quotes — never post confidential rates publicly.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Tag your Maharashtra district so nearby maintenance teams and dealers can respond faster.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              Following ({followedOrgs.length})
            </h3>
            {followedOrgs.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Follow industrial suppliers or plants from the feed to filter their updates.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {followedOrgs.map((org) => (
                  <li
                    key={org}
                    className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span className="truncate font-medium">{org}</span>
                    <button
                      type="button"
                      onClick={() => toggleFollowOrg(org)}
                      className="text-[11px] text-slate-400 hover:text-rose-600"
                    >
                      Unfollow
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
