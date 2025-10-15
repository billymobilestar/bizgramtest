'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api } from '@/app/providers'
import { Search, Filter, Tag, ThumbsUp, MessageSquare, Share2, Bookmark, UserPlus, Plus } from 'lucide-react'

type Sort = 'new' | 'top' | 'hot'
type When = 'any' | 'day' | 'week' | 'month' | 'year'

export default function UniverseClient() {
  const router = useRouter()

  // --- UI state (editable controls) ---
  const [uiQ, setUiQ] = useState('')
  const [uiSort, setUiSort] = useState<Sort>('new')
  const [uiWhen, setUiWhen] = useState<When>('any')
  const [uiTag, setUiTag] = useState('')

  // --- Applied state (used for fetching) ---
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('new')
  const [when, setWhen] = useState<When>('any')
  const [tag, setTag] = useState('')

  // compute dateFrom based on "when"
  const dateFrom = useMemo(() => {
    if (when === 'any') return undefined
    const now = Date.now()
    const days =
      when === 'day' ? 1 :
      when === 'week' ? 7 :
      when === 'month' ? 30 :
      when === 'year' ? 365 : 0
    return new Date(now - days * 24 * 60 * 60 * 1000).toISOString()
  }, [when])

  // --- data: Universe = posts without communitySlug ---
  const feed = api.discussions.listPosts.useInfiniteQuery(
    {
      q,
      sort,                       // 'new' | 'top' | 'hot'
      tags: tag ? [tag] : undefined,
      dateFrom,
      limit: 20
    },
    { getNextPageParam: (last) => last?.nextCursor ?? undefined }
  )

  // Map/Filter: show only real "discussion" posts (not Opinions feed),
  // but **do not** require author fields — backend may not return them yet.
  const items = useMemo(() => {
    const flat = feed.data?.pages.flatMap((p: any) => p.items) ?? []
    // If your backend exposes `origin: 'DISCUSSION' | 'OPINION'`, keep only 'DISCUSSION'.
    // If it doesn't expose `origin`, we show everything returned by the discussions list API.
    const onlyDiscussions = flat.filter((it: any) => !it.origin || it.origin === 'DISCUSSION')
    return onlyDiscussions
  }, [feed.data])

  // --- mutations ---
  const utils = api.useUtils?.()
  const likeMut = api.discussions.toggleLike.useMutation()
  const saveMut = api.discussions.savePost.useMutation()
  const unsaveMut = api.discussions.unsavePost.useMutation()
  // (Optional) follow/unfollow – these call names may differ in your app; adjust if needed
  const followMut = (api as any)?.follow?.follow?.useMutation?.() as any
  const unfollowMut = (api as any)?.follow?.unfollow?.useMutation?.() as any

  // --- handlers ---
  function applyFilters() {
    setQ((prev) => (prev !== uiQ ? uiQ : prev))
    setSort((prev) => (prev !== uiSort ? uiSort : prev))
    setWhen((prev) => (prev !== uiWhen ? uiWhen : prev))
    setTag((prev) => (prev !== uiTag ? uiTag : prev))
    if (q === uiQ && sort === uiSort && when === uiWhen && tag === uiTag) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      feed.refetch()
    }
  }

  async function handleLike(id: string, next: boolean, bump: (n: (v: number)=>number)=>void) {
    // optimistic
    bump((n) => (next ? n + 1 : Math.max(0, n - 1)))
    try {
      await likeMut.mutateAsync({ opinionId: id })
    } catch {
      // revert if failed
      bump((n) => (next ? Math.max(0, n - 1) : n + 1))
    }
  }

  async function handleSave(id: string, next: boolean, setSaved: (v: boolean)=>void) {
    setSaved(next)
    try {
      if (next) await saveMut.mutateAsync({ opinionId: id })
      else await unsaveMut.mutateAsync({ opinionId: id })
    } catch {
      setSaved(!next)
    }
  }

  async function handleShare(id: string) {
    const url = `${location.origin}/discussions/p/${id}`
    try {
      await navigator.clipboard.writeText(url)
      // could toast here
    } catch {
      window.open(url, '_blank')
    }
  }

  async function handleFollow(targetUserId: string, next: boolean, setFollowing: (v: boolean)=>void) {
    if (!followMut || !unfollowMut) return // router not wired yet
    setFollowing(next)
    try {
      if (next) await followMut.mutateAsync({ userId: targetUserId })
      else await unfollowMut.mutateAsync({ userId: targetUserId })
    } catch {
      setFollowing(!next)
    }
  }

  return (
    <div className="space-y-3">
      {/* Top bar: search + quick filters (compact) */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white px-2 py-2">
        <div className="flex items-center gap-1 flex-1 min-w-[220px]">
          <Search size={16} className="text-neutral-500" />
          <input
            className="w-full text-[13px] outline-none"
            placeholder="Search discussions…"
            value={uiQ}
            onChange={(e) => setUiQ(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[12px] text-neutral-500">Sort</span>
          <select
            value={uiSort}
            onChange={(e) => setUiSort(e.target.value as Sort)}
            className="rounded-md border px-2 py-1 text-[12px]"
          >
            <option value="new">New</option>
            <option value="top">Top</option>
            <option value="hot">Hot</option>
          </select>

          <span className="text-[12px] text-neutral-500">When</span>
          <select
            value={uiWhen}
            onChange={(e) => setUiWhen(e.target.value as When)}
            className="rounded-md border px-2 py-1 text-[12px]"
          >
            <option value="any">Any time</option>
            <option value="day">Past day</option>
            <option value="week">Past week</option>
            <option value="month">Past month</option>
            <option value="year">Past year</option>
          </select>

          <div className="hidden sm:flex items-center gap-1">
            <Tag size={14} className="text-neutral-500" />
            <input
              className="w-32 text-[12px] rounded-md border px-2 py-1"
              placeholder="Tag filter"
              value={uiTag}
              onChange={(e) => setUiTag(e.target.value)}
            />
          </div>

          <button
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px] hover:bg-neutral-50 disabled:opacity-50"
            onClick={applyFilters}
            disabled={feed.isFetching || feed.isLoading}
            title="Apply"
          >
            <Filter size={14} /> Apply
          </button>
          <Link
            href="/discussions/new"
            className="inline-flex items-center gap-1 rounded-md bg-black px-2.5 py-1.5 text-[12px] text-white hover:opacity-90"
            title="Create a new post"
          >
            <Plus size={14} /> Create
          </Link>
        </div>
      </div>

      {/* Error state */}
      {feed.isError && (
        <div className="rounded-lg border bg-white p-4 text-[13px] text-red-600">
          Failed to load discussions. Please try again.
        </div>
      )}

      {/* Loading skeleton */}
      {feed.isLoading && (
        <ul className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="rounded-lg border bg-white p-3 animate-pulse">
              <div className="h-3 w-1/3 bg-neutral-200 rounded" />
              <div className="mt-2 h-4 w-2/3 bg-neutral-200 rounded" />
              <div className="mt-3 h-3 w-1/2 bg-neutral-200 rounded" />
            </li>
          ))}
        </ul>
      )}

      {/* Empty */}
      {!feed.isLoading && !feed.isError && items.length === 0 && <EmptyUniverseState />}

      {/* Feed */}
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((it: any) => (
            <li key={it.id} className="rounded-lg border bg-white p-3">
              {/* Header: avatar + name + Follow */}
              <header className="mb-1 flex items-center gap-2">
                <div className="h-8 w-8 overflow-hidden rounded-full bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {it.author?.avatarUrl ? <img src={it.author.avatarUrl} alt="" className="h-full w-full object-cover" /> : null}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium">
                    {it.author?.displayName || it.authorName || 'Someone'}
                    {it.author?.handle || it.authorHandle ? (
                      <span className="text-neutral-500"> @{it.author?.handle || it.authorHandle}</span>
                    ) : null}
                  </div>
                </div>
                {!!it.author?.userId && (
                  <FollowButton
                    isFollowing={!!it.author?.isFollowing}
                    onToggle={async (next) => {
                      await handleFollow(it.author!.userId as string, next, () => {})
                    }}
                  />
                )}
              </header>

              {/* Title + body */}
              <Link href={`/discussions/p/${it.id}`} className="block font-medium text-[14px]">
                {it.title || 'Untitled'}
              </Link>
              {it.text && (
                <p className="mt-1 text-[13px] text-neutral-700 whitespace-pre-wrap line-clamp-6">{it.text}</p>
              )}

              {/* tags */}
              {Array.isArray(it.tags) && it.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {it.tags.map((t: string) => (
                    <span key={t} className="rounded-full bg-neutral-50 border px-2 py-0.5 text-[11px]">#{t}</span>
                  ))}
                </div>
              )}

              {/* Footer actions + createdAt AT THE BOTTOM */}
              <footer className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[12px] text-neutral-700">
                  <LikeButton
                    initialCount={it.reactionCount ?? 0}
                    onToggle={(next, bump) => handleLike(it.id, next, bump)}
                  />
                  <button
                    onClick={() => router.push(`/discussions/p/${it.id}`)}
                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-neutral-50"
                  >
                    <MessageSquare size={14} /> <span>Comment</span>
                  </button>
                  <button
                    onClick={() => handleShare(it.id)}
                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-neutral-50"
                  >
                    <Share2 size={14} /> <span>Share</span>
                  </button>
                  <SaveButton
                    initialSaved={!!it.saved}
                    onToggle={(next, setSaved) => handleSave(it.id, next, setSaved)}
                  />
                </div>
                <time className="text-[12px] text-neutral-500" dateTime={String(it.createdAt)}>
                  {new Date(it.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </footer>
            </li>
          ))}
        </ul>
      )}

      {/* Load more */}
      {items.length > 0 && feed.hasNextPage && (
        <div className="pt-2">
          <button
            onClick={() => feed.fetchNextPage()}
            className="w-full rounded-md border bg-white py-2 text-[13px] hover:bg-neutral-50 disabled:opacity-50"
            disabled={feed.isFetchingNextPage}
          >
            {feed.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  )
}

function EmptyUniverseState() {
  return (
    <div className="rounded-lg border bg-white p-6 text-center">
      <div className="text-[14px] font-medium">No discussions yet</div>
      <p className="mt-1 text-[12px] text-neutral-600">
        Try changing filters or be the first to start a discussion.
      </p>
      <div className="mt-3">
        <Link
          href="/discussions/new"
          className="inline-flex items-center rounded-md bg-black px-3 py-1.5 text-[12px] text-white hover:opacity-90"
        >
          Create a post
        </Link>
      </div>
    </div>
  )
}

/* --- tiny inline buttons with optimistic states --- */

function LikeButton({ initialCount, onToggle }: {
  initialCount: number
  onToggle: (next: boolean, bump: (updater: (n: number)=>number) => void) => void
}) {
  const [liked, setLiked] = useState(false)
  const [count, setCount] = useState(initialCount)
  return (
    <button
      onClick={() => { const next = !liked; setLiked(next); onToggle(next, setCount) }}
      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-neutral-50"
    >
      <ThumbsUp size={14} className={liked ? 'fill-current' : ''} /> <span>{count}</span>
    </button>
  )
}

function SaveButton({ initialSaved, onToggle }: {
  initialSaved: boolean
  onToggle: (next: boolean, setSaved: (v: boolean)=>void) => void
}) {
  const [saved, setSaved] = useState(!!initialSaved)
  return (
    <button
      onClick={() => { const next = !saved; setSaved(next); onToggle(next, setSaved) }}
      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-neutral-50"
    >
      <Bookmark size={14} className={saved ? 'fill-current' : ''} /> <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  )
}

function FollowButton({ isFollowing = false, onToggle }: {
  isFollowing?: boolean
  onToggle: (next: boolean) => void
}) {
  const [following, setFollowing] = useState(!!isFollowing)
  return (
    <button
      onClick={() => { const next = !following; setFollowing(next); onToggle(next) }}
      className="ml-auto inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px] hover:bg-neutral-50"
      title={following ? 'Unfollow' : 'Follow'}
    >
      <UserPlus size={14} /> {following ? 'Following' : 'Follow'}
    </button>
  )
}