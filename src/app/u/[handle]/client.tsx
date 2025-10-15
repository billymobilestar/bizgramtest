'use client'

import Link from 'next/link'
import Button from '@/components/ui/Button'
import { api } from '@/app/providers'
import PostCard from '@/components/PostCard'
import NewDMButton from '@/components/NewDMButton'
import { useMemo, useState } from 'react'
import { useUser } from '@clerk/nextjs'
import ExperienceSection from '@/components/profile/ExperienceSection'

export default function Client({ handle }: { handle: string }) {
  // --------- HOOKS (fixed order, top-only) ----------
  const { user } = useUser()

  // Profile for this handle
  const profileQuery = api.profile.getByHandle.useQuery({ handle })

  // Local UI state (must be declared before any conditional returns)
  const [expOpen, setExpOpen] = useState(false)

  // We derive id early & keep a stable fallback value so hooks below
  // do not change their call order or shape between renders.
  const prof = profileQuery.data ?? null
  const profileId: string = prof?.id ?? 'placeholder-profile-id'
  const profUserId: string | null = prof?.userId ?? null

  // Follow status: always call the hook; gate network via `enabled`
  const followStatus = api.follow.status.useQuery(
    { profileId },
    { enabled: !!prof?.id }
  )
  const toggleFollow = api.follow.toggle.useMutation({
    onSuccess: () => followStatus.refetch(),
  })

  // Posts by author: always call the hook; gate via `enabled`
  const byAuthor = api.feed.byAuthor.useInfiniteQuery(
    { profileId, limit: 18 },
    {
      enabled: !!prof?.id,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
    }
  )

  // --------- DERIVED VALUES (no hooks below returns) ----------
  const professionsText = useMemo(() => {
    if (!prof) return ''
    return (prof.professions?.length ? prof.professions : [prof.profession].filter(Boolean)).join(' • ')
  }, [prof])

  const locationText = useMemo(() => {
    if (!prof) return ''
    return [prof.city, prof.region].filter(Boolean).join(', ')
  }, [prof])

  const dayRateLabel = useMemo(() => {
    const rate = (prof as any)?.dayRate as number | undefined
    if (!rate || Number.isNaN(rate)) return null
    try {
      const currency = (prof as any)?.currency || 'USD'
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(rate)
    } catch {
      return `$${Math.round(rate)}`
    }
  }, [prof])

  const accountTypeLabel = prof?.accountType === 'COMPANY' ? 'Company' : 'Personal'
  const posts = byAuthor.data?.pages.flatMap((pg: any) => pg.items) ?? []
  const isOwn = user?.id && profUserId ? user.id === profUserId : false

  // --------- RENDER (no hooks below this line) ----------
  // Keep a consistent render path to avoid hook-order changes.
  // Show lightweight placeholders instead of early-returning different trees.
  if (profileQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="card p-4">Loading…</div>
      </div>
    )
  }

  if (!prof) {
    return <p className="text-red-600">Profile not found.</p>
  }

  return (
    <div className="space-y-4">
      {/* Header card */}
      <div className="card p-4 flex items-center gap-4">
        <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-200">
          {prof.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={prof.avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : null}
        </div>

        <div className="flex-1">
          <div className="text-xl font-semibold">
            {prof.displayName} <span className="text-gray-500">@{prof.handle}</span>
          </div>

          <div className="mt-1 text-sm text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
            {professionsText && <span>{professionsText}</span>}
            {locationText && <span>• {locationText}</span>}
            {prof.accountType && (
              <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs">
                {accountTypeLabel}
              </span>
            )}
            {dayRateLabel && (
              <span className="inline-flex items-center rounded-full bg-neutral-50 border px-2 py-0.5 text-xs">
                Day rate: {dayRateLabel}
              </span>
            )}
          </div>

          {prof.bio && <p className="text-sm text-gray-700 mt-2 max-w-xl">{prof.bio}</p>}

          {prof.portfolioUrl && (
            <a
              href={prof.portfolioUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center mt-2 px-3 py-1 rounded-lg border hover:bg-gray-50"
            >
              SHOWREEL
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          {/* View Work Experience – visible for everyone */}
          <button
            type="button"
            onClick={() => setExpOpen(true)}
            className="inline-flex items-center px-3 py-2 rounded-lg border hover:bg-gray-50 text-sm"
            aria-label="View work experience"
          >
            View work experience
          </button>

          {/* Manage link – only for owner */}
          {isOwn && (
            <Link
              href="/account/experience"
              className="inline-flex items-center px-3 py-2 rounded-lg border hover:bg-gray-50 text-sm"
              aria-label="Manage your work experience"
            >
              Manage
            </Link>
          )}

          <Button
            variant="outline"
            disabled={toggleFollow.isPending}
            onClick={() => toggleFollow.mutate({ profileId: prof.id })}
          >
            {toggleFollow.isPending ? '…' : followStatus.data?.following ? 'Unfollow' : 'Follow'}
          </Button>

          {/* Always allow starting a DM */}
          {profUserId && <NewDMButton toUserId={profUserId} className="btn btn-outline" />}
        </div>
      </div>

      {/* Posts grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {posts.map((p: any) => (
          <PostCard key={p.id} post={p} />
        ))}
        {!posts.length && <div className="text-sm text-neutral-500 p-4">No posts yet.</div>}
      </div>

      {/* Quick view modal for Experience */}
      {expOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setExpOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-base font-semibold">Work history</h3>
              <button
                onClick={() => setExpOpen(false)}
                className="rounded-md px-2 py-1 text-sm hover:bg-neutral-100"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-4">
              <ExperienceSection handle={prof.handle} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
