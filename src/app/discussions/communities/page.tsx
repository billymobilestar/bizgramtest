'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { api } from '@/app/providers'
import { Plus, Users, Search, AlertCircle } from 'lucide-react'

// tiny helper so we don't pull a lib just for slugging
function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 32)
}

type CommunityAppearance =
  | { type: 'photo'; url: string }
  | { type: 'solid'; color: string }
  | { type: 'gradient'; from: string; to: string; direction?: 'to-r' | 'to-b' | 'to-tr' | 'to-br' };

function readAppearance(slug: string): CommunityAppearance | null {
  try {
    const raw = localStorage.getItem(`community_header_${slug}`)
    return raw ? JSON.parse(raw) as CommunityAppearance : null
  } catch {
    return null
  }
}

function styleFromAppearance(app: CommunityAppearance | null, fallbackUrl?: string): React.CSSProperties {
  // default/fallback styles (optional cover image)
  if (!app) {
    if (fallbackUrl) {
      return {
        backgroundImage: `url(${fallbackUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
    }
    return {}
  }

  if (app.type === 'photo') {
    return {
      backgroundImage: `url(${app.url})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    }
  }

  if (app.type === 'solid') {
    // use backgroundColor so Tailwind bg-* utilities won't override it
    return {
      backgroundColor: app.color,
    }
  }

  // gradient
  const dirMap: Record<string, string> = {
    'to-r': 'to right',
    'to-b': 'to bottom',
    'to-tr': 'to top right',
    'to-br': 'to bottom right',
  }
  const dir = (app as any).direction && dirMap[(app as any).direction] ? dirMap[(app as any).direction] : 'to right'
  return {
    backgroundImage: `linear-gradient(${dir}, ${(app as any).from}, ${(app as any).to})`,
  }
}

export default function CommunitiesPage() {
  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('') // debounced search value
  const [open, setOpen] = useState(false)

  // --- Create form state ---
  const [form, setForm] = useState({
    name: '',
    slug: '',
    topic: '',
    tags: '',
  })
  const [slugTouched, setSlugTouched] = useState(false)

  const [cardStyles, setCardStyles] = useState<Record<string, React.CSSProperties>>({})

  // derive booleans
  const canSubmit = useMemo(() => !!(form.name.trim() && form.slug.trim()), [form.name, form.slug])
  const isSlugValid = useMemo(() => /^([a-z0-9-]{3,32})$/.test(form.slug.trim()), [form.slug])

  // Debounce search to reduce chattiness
  useEffect(() => {
    const t = setTimeout(() => setAppliedQ(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])

  // auto-suggest slug from name until user edits slug manually
  useEffect(() => {
    if (!slugTouched) {
      const next = slugify(form.name)
      setForm(f => ({ ...f, slug: next }))
    }
  }, [form.name, slugTouched])

  // ✅ Declare queries/mutations BEFORE any effect that reads them
  const list = api.discussions.listCommunities.useQuery({ q: appliedQ || undefined, limit: 40 })
  const utils = api.useUtils?.()
  const create = api.discussions.createCommunity.useMutation({
    onSuccess: async () => {
      setOpen(false)
      setForm({ name: '', slug: '', topic: '', tags: '' })
      setSlugTouched(false)
      try { await list.refetch() } catch {}
      try { await utils?.discussions?.listCommunities?.invalidate?.() } catch {}
    },
  })

  // Use list after it exists
  useEffect(() => {
    const items = list.data?.items ?? []
    const next: Record<string, React.CSSProperties> = {}
    for (const c of items) {
      const app = typeof window !== 'undefined' ? readAppearance(c.slug) : null
      next[c.slug] = styleFromAppearance(app, c.coverUrl || undefined)
    }
    setCardStyles(next)
  }, [list.data?.items])

  const handleCreate = () => {
    if (!canSubmit || !isSlugValid) return
    create.mutate({
      name: form.name.trim(),
      slug: form.slug.trim(),
      topic: form.topic.trim() || undefined,
      tags: form.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    })
  }

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-lg border bg-white px-2 py-2 w-full max-w-md">
          <Search size={16} className="text-neutral-500" />
          <input
            className="w-full text-[13px] outline-none"
            placeholder="Search communities…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 rounded-md bg-black px-3 py-2 text-[12px] text-white hover:opacity-90"
        >
          <Plus size={14} /> New community
        </button>
      </div>

      {/* Empty */}
      {!list.isLoading && (list.data?.items?.length ?? 0) === 0 && (
        <div className="rounded-lg border bg-white p-6 text-center">
          <div className="text-[14px] font-medium">No communities found</div>
          <p className="mt-1 text-[12px] text-neutral-600">
            Try a different search, or create the first one.
          </p>
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
        {(list.data?.items ?? []).map((c: any) => (
          <Link
            key={c.id}
            href={`/discussions/c/${c.slug}`}
            className="rounded-lg border p-3 hover:shadow-sm transition overflow-hidden"
            style={cardStyles[c.slug] || (c.coverUrl ? { backgroundImage: `url(${c.coverUrl})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : { backgroundColor: '#ffffff' })}
          >
            <div className="rounded-md bg-white/80 backdrop-blur-[1px] p-0.5">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-full overflow-hidden bg-neutral-100 shrink-0">
                  {c.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[11px] text-neutral-500">
                      {c.name?.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium">{c.name}</div>
                  <div className="text-[11px] text-neutral-600 truncate">c/{c.slug}</div>
                </div>
              </div>
              {c.topic && <div className="mt-2 text-[12px] text-neutral-700 line-clamp-2">{c.topic}</div>}
              <div className="mt-2 flex items-center gap-1 text-[11px] text-neutral-600">
                <Users size={12} /> {c.memberCount ?? 0} members
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Create dialog (very small, inline) */}
      {open && (
        <div className="fixed inset-0 z-40 bg-black/40" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            className="absolute left-1/2 top-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[14px] font-semibold">Create community</div>
            <div className="mt-2 grid gap-2">
              <input
                className="rounded-md border px-2 py-1.5 text-[13px]"
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <input
                className="rounded-md border px-2 py-1.5 text-[13px]"
                placeholder="Slug (e.g. cinematography)"
                value={form.slug}
                onChange={(e) => { setForm((f) => ({ ...f, slug: e.target.value.replace(/\s+/g, '-').toLowerCase() })); setSlugTouched(true) }}
                onBlur={() => setForm(f => ({ ...f, slug: slugify(f.slug) }))}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              {!isSlugValid && form.slug && (
                <div className="flex items-center gap-1 text-[11px] text-red-600">
                  <AlertCircle size={12} /> Use 3–32 lowercase letters, numbers or dashes.
                </div>
              )}
              <input
                className="rounded-md border px-2 py-1.5 text-[13px]"
                placeholder="Topic (short description)"
                value={form.topic}
                onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <input
                className="rounded-md border px-2 py-1.5 text-[13px]"
                placeholder="Tags (comma separated)"
                value={form.tags}
                onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />

              {create.error && (
                <div className="text-[11px] text-red-600">{(create.error as any)?.message || 'Failed to create.'}</div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  className="rounded-md border px-3 py-1.5 text-[12px] hover:bg-neutral-50"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="rounded-md bg-black px-3 py-1.5 text-[12px] text-white disabled:opacity-50"
                  disabled={!canSubmit || !isSlugValid || create.isPending}
                  onClick={handleCreate}
                >
                  {create.isPending ? 'Creating…' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}