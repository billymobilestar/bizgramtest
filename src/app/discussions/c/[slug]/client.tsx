'use client'

import { useEffect, useMemo, useState } from 'react'
import { api } from '@/app/providers'
import Link from 'next/link'
import { Search, Palette, X, Users } from 'lucide-react'
import { useUser } from '@clerk/nextjs'

export default function Client({ slug }: { slug: string }) {
  const { user } = useUser()
  const currentUserId = user?.id || null

  // ---- Header customization state (client-only persisted) ----
  type HeaderStyle =
    | { kind: 'photo'; url: string | null }
    | { kind: 'gradient'; from: string; to: string; direction: 'to-r' | 'to-b' | 'to-tr' | 'to-br' }

  const STORAGE_KEY = `community_header_${slug}`

  const [headerStyle, setHeaderStyle] = useState<HeaderStyle>({ kind: 'photo', url: null })
  const [customOpen, setCustomOpen] = useState(false)
  const [tab, setTab] = useState<'gradient' | 'photo'>('gradient')

  // Draft controls for the dialog
  const [gradFrom, setGradFrom] = useState('#dbeafe')     // blue-100
  const [gradTo, setGradTo] = useState('#bfdbfe')         // blue-200
  const [gradDir, setGradDir] = useState<'to-r' | 'to-b' | 'to-tr' | 'to-br'>('to-r')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)

  // Load persisted (per-browser) style
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as HeaderStyle
        setHeaderStyle(parsed)
        if (parsed.kind === 'gradient') {
          setGradFrom(parsed.from); setGradTo(parsed.to); setGradDir(parsed.direction)
        }
      } else {
        const g = randomGradient()
        setHeaderStyle(g)
        setGradFrom(g.from); setGradTo(g.to); setGradDir(g.direction)
        persistLocal(g)
      }
    } catch {
      const g = randomGradient()
      setHeaderStyle(g)
      setGradFrom(g.from); setGradTo(g.to); setGradDir(g.direction)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [STORAGE_KEY])

  function persistLocal(style: HeaderStyle) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(style)) } catch {}
  }

  function randomGradient(): Extract<HeaderStyle, { kind: 'gradient' }> {
    const colors = [
      ['#dbeafe', '#bfdbfe'], // blue-100 → blue-200
      ['#fde68a', '#fca5a5'], // amber → red
      ['#a7f3d0', '#93c5fd'], // emerald → blue
      ['#fbcfe8', '#c7d2fe'], // pink → indigo
      ['#fee2e2', '#fde68a'], // rose → amber
      ['#f5d0fe', '#c7d2fe'], // fuchsia → indigo
    ]
    const dirs: Array<'to-r' | 'to-b' | 'to-tr' | 'to-br'> = ['to-r', 'to-b', 'to-tr', 'to-br']
    const [from, to] = colors[Math.floor(Math.random() * colors.length)]
    const direction = dirs[Math.floor(Math.random() * dirs.length)]
    return { kind: 'gradient', from, to, direction }
  }

  // Compute CSS style for header box
  const headerBoxStyle: React.CSSProperties = useMemo(() => {
    if (headerStyle.kind === 'gradient') {
      const dirMap: Record<HeaderStyle['direction'], string> = {
        'to-r': 'to right',
        'to-b': 'to bottom',
        'to-tr': 'to top right',
        'to-br': 'to bottom right',
      }
      return {
        backgroundImage: `linear-gradient(${dirMap[headerStyle.direction]}, ${headerStyle.from}, ${headerStyle.to})`,
      }
    }
    const url = headerStyle.url || ''
    return url
      ? { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
      : { backgroundColor: '#f5f5f5', backgroundImage: 'none' }
  }, [headerStyle])

  // ---- Search/sort UI ----
  const [qUI, setQUI] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'hot' | 'trending' | 'top' | 'commented' | 'new'>('hot')

  useEffect(() => {
    const t = setTimeout(() => setQ(qUI.trim()), 300)
    return () => clearTimeout(t)
  }, [qUI])

  // ---- Data ----
  const posts = api.discussions.listPosts.useInfiniteQuery(
    { q, sort, limit: 20, communitySlug: slug },
    { getNextPageParam: (last) => last?.nextCursor ?? undefined, enabled: !!slug }
  )
  const items = useMemo(() => posts.data?.pages.flatMap((p: any) => p.items) ?? [], [posts.data])

  const header = api.discussions.getCommunityBySlug.useQuery({ slug }, { enabled: !!slug })

  // Members list (used as source of truth for membership)
  const useMembersQuery = (
    (api as any)?.discussions?.getCommunityMembers?.useQuery ||
    (api as any)?.discussions?.listMembers?.useQuery ||
    (api as any)?.community?.members?.useQuery
  ) as undefined | ((args: { slug: string; limit?: number }) => { data: any; isLoading?: boolean; error?: any })

  const membersQ = useMembersQuery ? useMembersQuery({ slug, limit: 200 }) : { data: null, isLoading: false, error: null }

  const members = useMemo(() => {
    const raw = (membersQ as any).data
    const arr = raw?.items ?? raw?.members ?? raw ?? []
    if (!Array.isArray(arr)) return []
    return arr.map((m: any) => ({
      id: m.userId || m.id || m.user?.id,
      displayName: m.displayName || m.user?.displayName || m.name || 'Member',
      handle: m.handle || m.user?.handle || m.username || '',
      avatarUrl: m.avatarUrl || m.user?.avatarUrl || null,
    }))
  }, [membersQ])

  // Ownership (owner can customize header)
  const ownerUserId = (header.data as any)?.ownerUserId ?? (header.data as any)?.creatorUserId ?? null
  const isOwner = !!currentUserId && !!ownerUserId && currentUserId === ownerUserId

  // 🔑 Derive membership from members list (no more viewerIsMember flicker)
  const isMember = useMemo(
    () => !!currentUserId && members.some((m: any) => m.id === currentUserId),
    [members, currentUserId]
  )

  const visibleItems = useMemo(() => {
    return (items as any[]).filter((p: any) => {
      const approved = (p.approved !== false) // treat undefined as approved (back-compat)
      const isMine = !!currentUserId && (p.authorUserId === currentUserId || p.author?.userId === currentUserId)
      return approved || isOwner || isMine
    })
  }, [items, isOwner, currentUserId])

  const updateMeta = api.discussions.updateCommunityMeta.useMutation()
  const join = api.discussions.joinCommunity.useMutation()
  const leave = api.discussions.leaveCommunity.useMutation()
  const utils = api.useUtils?.()

  // Prefer server cover when style is "photo" and no local override exists
  useEffect(() => {
    if (header.data?.coverUrl && headerStyle.kind === 'photo' && !headerStyle.url) {
      setHeaderStyle({ kind: 'photo', url: header.data.coverUrl })
    }
  }, [header.data?.coverUrl, headerStyle.kind, headerStyle.url])

  // ---- Join/Leave with proper refetch & feedback ----
  const [busyJoin, setBusyJoin] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  async function toggleMembership() {
    if (!currentUserId) {
      alert('Please sign in to join this community.')
      return
    }
    if (!join || !leave) return

    setBusyJoin(true)
    setJoinError(null)
    try {
      if (!isMember) {
        await join.mutateAsync({ slug })
      } else {
        await leave.mutateAsync({ slug })
      }
      // Invalidate/refetch the **members** list (truth source) + header counts
      try { await (membersQ as any)?.refetch?.() } catch {}
      try { await header.refetch() } catch {}
      try { await utils?.discussions?.listCommunities?.invalidate?.() } catch {}
      try { await utils?.discussions?.getCommunityBySlug?.invalidate?.({ slug }) } catch {}
      try { await utils?.discussions?.getCommunityMembers?.invalidate?.({ slug }) } catch {}
    } catch (e: any) {
      console.error(e)
      setJoinError(e?.message || 'Failed to update membership.')
      alert('Failed to update membership.')
    } finally {
      setBusyJoin(false)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        {/* Header (customizable background) */}
        <div className="relative overflow-hidden rounded-xl border" style={headerBoxStyle}>
          <div className="absolute inset-0 bg-black/5" />
          <div className="relative p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-2xl font-semibold text-black drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]">
                  {header.data?.name ?? slug}
                </div>
                {header.data?.topic && (
                  <div className="text-sm text-gray-700">
                    {header.data.topic}
                  </div>
                )}
                <div className="mt-1 text-xs text-gray-600">
                  {header.data?.memberCount ?? 0} members • {header.data?.postCount ?? 0} posts
                </div>
                <div className="mt-1 text-xs text-gray-700">
                  Owner:{' '}
                  {(header.data as any)?.ownerDisplayName ? (
                    <Link href={`/u/${(header.data as any)?.ownerHandle || ''}`} className="underline">
                      {(header.data as any).ownerDisplayName}
                    </Link>
                  ) : (
                    (header.data as any)?.ownerName || '—'
                  )}
                </div>
              </div>

              {isOwner ? (
                <button
                  onClick={() => setCustomOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md bg-black px-3 py-2 text-[12px] text-white hover:opacity-90"
                  title="Customize header"
                >
                  <Palette size={14} /> Customize
                </button>
              ) : (
                <button
                  onClick={toggleMembership}
                  disabled={busyJoin}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-2 text-[12px] hover:opacity-90 ${isMember ? 'bg-neutral-200 text-black' : 'bg-black text-white'}`}
                  title={isMember ? 'Leave community' : 'Join community'}
                >
                  {busyJoin ? (isMember ? 'Leaving…' : 'Joining…') : (isMember ? 'Joined' : 'Join')}
                </button>
              )}
            </div>

            {joinError && (
              <div className="mt-2 rounded bg-rose-50 px-2 py-1 text-xs text-rose-700">
                {joinError}
              </div>
            )}

            <div className="mt-2">
              <Link href="/discussions" className="text-sm underline">Back to Discussions</Link>
            </div>
          </div>
        </div>

        {/* Customize dialog (owner only) */}
        {isOwner && customOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4" onClick={() => setCustomOpen(false)}>
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-lg rounded-lg border bg-white p-4 text-sm shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="text-base font-semibold">Customize header</div>
                <button onClick={() => setCustomOpen(false)} className="rounded px-2 py-1 hover:bg-neutral-50">
                  <X className="inline -mt-0.5" size={16} /> Close
                </button>
              </div>

              <div className="mb-3 inline-flex rounded-md border bg-white p-0.5 text-xs">
                <button className={`rounded px-2 py-1 ${tab === 'photo' ? 'bg-neutral-100' : ''}`} onClick={() => setTab('photo')}>Photo</button>
                <button className={`rounded px-2 py-1 ${tab === 'gradient' ? 'bg-neutral-100' : ''}`} onClick={() => setTab('gradient')}>Gradient</button>
              </div>

              {tab === 'photo' && (
                <div className="grid gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs"
                  />
                  <div className="text-xs text-neutral-600">
                    Choose an image to upload. We will save it as the community cover.
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      className="rounded-md border px-3 py-1.5 text-[12px] hover:bg-neutral-50 disabled:opacity-50"
                      disabled={!photoFile || photoBusy}
                      onClick={async () => {
                        if (!photoFile) return
                        setPhotoBusy(true)
                        try {
                          const fd = new FormData()
                          fd.append('file', photoFile)
                          const res = await fetch('/api/storage/signed-upload', { method: 'POST', body: fd })
                          if (!res.ok) throw new Error('Upload failed')
                          const json = await res.json()
                          const url: string = json.url || json.publicUrl || json.Location || ''
                          if (!url) throw new Error('No URL returned')
                          await updateMeta.mutateAsync({ slug, patch: { coverUrl: url } })
                          const style: HeaderStyle = { kind: 'photo', url }
                          setHeaderStyle(style)
                          persistLocal(style)
                          setCustomOpen(false)
                        } catch (e) {
                          console.error(e)
                          alert('Failed to upload cover')
                        } finally {
                          setPhotoBusy(false)
                        }
                      }}
                    >
                      {photoBusy ? 'Uploading…' : 'Apply photo'}
                    </button>
                  </div>
                </div>
              )}

              {tab === 'gradient' && (
                <div className="grid gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs w-16">From</label>
                    <input type="color" value={gradFrom} onChange={(e) => setGradFrom(e.target.value)} />
                    <input className="w-28 rounded-md border px-2 py-1 text-xs" value={gradFrom} onChange={(e) => setGradFrom(e.target.value)} />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs w-16">To</label>
                    <input type="color" value={gradTo} onChange={(e) => setGradTo(e.target.value)} />
                    <input className="w-28 rounded-md border px-2 py-1 text-xs" value={gradTo} onChange={(e) => setGradTo(e.target.value)} />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs w-16">Direction</label>
                    <select
                      className="rounded-md border px-2 py-1 text-xs"
                      value={gradDir}
                      onChange={(e) => setGradDir(e.target.value as any)}
                    >
                      <option value="to-r">Left → Right</option>
                      <option value="to-b">Top → Bottom</option>
                      <option value="to-tr">Left → Top-right</option>
                      <option value="to-br">Left → Bottom-right</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      className="rounded-md border px-3 py-1.5 text-[12px] hover:bg-neutral-50"
                      onClick={() => {
                        const style: HeaderStyle = { kind: 'gradient', from: gradFrom, to: gradTo, direction: gradDir }
                        setHeaderStyle(style)
                        persistLocal(style)
                        setCustomOpen(false)
                      }}
                    >
                      Apply gradient
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Search + Sort */}
        <div className="flex items-center gap-2">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <input
              className="w-full rounded-lg border px-9 py-2 text-sm"
              placeholder="Search in this community…"
              value={qUI}
              onChange={(e) => setQUI(e.target.value)}
            />
          </div>
          <select
            className="rounded-lg border px-2 py-2 text-sm"
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
          >
            <option value="hot">Hot</option>
            <option value="trending">Trending</option>
            <option value="top">Top</option>
            <option value="commented">Most discussed</option>
            <option value="new">New</option>
          </select>
        </div>

        {/* Error */}
        {posts.isError && (
          <div className="rounded-xl border bg-white p-4 text-sm text-red-600">Failed to load posts.</div>
        )}

        {/* Empty */}
        {!posts.isLoading && !posts.isError && items.length === 0 && (
          <div className="rounded-xl border bg-white p-6 text-center text-sm">
            <div className="font-medium">No posts in this community yet</div>
            <p className="mt-1 text-neutral-500">Be the first to start a discussion.</p>
          </div>
        )}

        {/* Feed */}
        <div className="space-y-3">
          {visibleItems.map((post: any) => (
            <div key={post.id} className="rounded-xl border bg-white p-4">
              {/* Header: author + when (small) */}
              <div className="mb-1 flex items-center gap-2 text-xs text-neutral-600">
                <div className="h-7 w-7 overflow-hidden rounded-full bg-neutral-100">
                  {post.author?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.author.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium text-neutral-800">
                    {post.author?.displayName || post.authorName || 'Someone'}
                  </div>
                  {(post.author?.handle || post.authorHandle) && (
                    <div className="truncate text-neutral-500">@{post.author?.handle || post.authorHandle}</div>
                  )}
                </div>
              </div>

              {post.title && <div className="font-semibold">{post.title}</div>}
              {post.text && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">{post.text}</p>
              )}
              {post.approved === false && currentUserId && (post.authorUserId === currentUserId || post.author?.userId === currentUserId) && !isOwner && (
                <div className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                  Awaiting approval by the moderator
                </div>
              )}

              {/* Actions */}
              <div className="mt-2 flex items-center gap-3 text-sm text-gray-600">
                <button aria-label="Like">👍</button><span>{post.reactionCount ?? 0}</span>
                <button aria-label="Comments">💬</button><span>{post.commentCount ?? 0}</span>
                <Link href={`/discussions/p/${post.id}`} className="underline">Open</Link>
                <span className="ml-auto text-xs text-neutral-500">
                  {post.createdAt ? new Date(post.createdAt).toLocaleString() : ''}
                </span>
              </div>
            </div>
          ))}

          {posts.isLoading && <div className="rounded-xl border bg-white p-4 text-sm text-neutral-600">Loading…</div>}

          {items.length > 0 && posts.hasNextPage && !posts.isFetching && (
            <div className="flex justify-center">
              <button
                className="rounded-lg border px-3 py-1.5 hover:bg-gray-50"
                onClick={() => posts.fetchNextPage()}
              >
                Load more
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right rail */}
      <aside className="space-y-3">
        {/* Members panel */}
        <div className="rounded-xl border bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-sm font-medium">
              <Users size={16} /> Members
            </div>
            <div className="text-xs text-neutral-500">{members.length}</div>
          </div>

          {((membersQ as any).isLoading) ? (
            <div className="text-xs text-neutral-500">Loading…</div>
          ) : members.length === 0 ? (
            <div className="text-xs text-neutral-500">No members yet.</div>
          ) : (
            <ul className="space-y-2">
              {members.map((m: any) => {
                const href = m.handle ? `/u/${m.handle}` : `/u/${m.id}`
                return (
                  <li key={m.id} className="flex items-center gap-2">
                    <div className="h-7 w-7 overflow-hidden rounded-full bg-neutral-100">
                      {m.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <Link href={href} className="block truncate text-sm font-medium hover:underline">{m.displayName}</Link>
                      {m.handle && <div className="truncate text-xs text-neutral-500">@{m.handle}</div>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border bg-white p-3">Trending here (coming soon)</div>
      </aside>
    </div>
  )
}