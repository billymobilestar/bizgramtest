'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api } from '@/app/providers'
import { useState, useCallback, useRef, useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'

export default function Client({ id }: { id: string }) {
  const router = useRouter()
  const q = api.dashboard.byId.useQuery({ id })
  const d = q.data
  const updCover = api.dashboard.updateCover.useMutation({
    onSuccess: () => q.refetch()
  })
  const createProject = api.projects.create.useMutation({
    onSuccess: (res) => router.push(`/projects/${res.id}`)
  })
  const [busy, setBusy] = useState(false)
  // Optional focal point controls (percentages; fall back to center)
  const [focalX, setFocalX] = useState<number>(50)
  const [focalY, setFocalY] = useState<number>(50)
  const [adjusting, setAdjusting] = useState(false)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!d) return
    const fx = (d as any).coverFocalX
    const fy = (d as any).coverFocalY
    if (typeof fx === 'number') setFocalX(fx)
    if (typeof fy === 'number') setFocalY(fy)
  }, [d])

  const onSetFocal = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!adjusting || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    setFocalX(Math.max(0, Math.min(100, x)))
    setFocalY(Math.max(0, Math.min(100, y)))
  }, [adjusting])

  async function onPickCover(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f || !d) return
    setBusy(true)
    try {
      // Ask server for a signed upload token + path
      const res = await fetch('/api/storage/signed-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: f.name,
          contentType: f.type,
          folder: 'dashboards',
          bucket: 'public', // must match your server/bucket
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.error || 'Failed to get upload URL')
      }
      const data = (await res.json()) as { path: string; token: string; publicUrl: string }
      if (!data?.token || !data?.path) throw new Error('Invalid upload response')

      // Upload file to Supabase using the signed URL token
      const up = await supabase.storage.from('public').uploadToSignedUrl(data.path, data.token, f)
      if (up.error) throw up.error

      // Use returned publicUrl (prefers server-computed)
      const publicUrl = data.publicUrl
      await updCover.mutateAsync({
        id: d.id,
        coverUrl: publicUrl,
        // Pass focal if the server accepts it; harmless if ignored
        coverFocalX: Math.round(focalX),
        coverFocalY: Math.round(focalY),
      } as any)
    } catch (err) {
      alert((err as any)?.message || 'Failed to update cover')
    } finally {
      setBusy(false)
      e.target.value = ''
    }
  }

  if (!d) return <div>Loading…</div>

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8 py-6">
      {/* Cover header */}
      <div className="rounded-2xl overflow-hidden shadow">
        <div
          ref={containerRef}
          className="relative aspect-[21/9] bg-neutral-100 select-none"
          onMouseMove={onSetFocal}
          onClick={e => { if (adjusting) onSetFocal(e as any) }}
        >
          {d.coverUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={d.coverUrl}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                style={{ objectPosition: `${focalX}% ${focalY}%` }}
              />
              {/* Focal marker */}
              {adjusting && (
                <div
                  className="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full border-2 border-white shadow"
                  style={{ left: `${focalX}%`, top: `${focalY}%`, transform: 'translate(-50%, -50%)' }}
                />
              )}
            </>
          ) : null}
          {/* Subtle gradient overlay for readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />
          {/* Action bar */}
          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between">
            <div className="rounded-xl px-3 py-2 bg-white/85 backdrop-blur shadow-sm">
              <div className="text-lg font-semibold">{d.name}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="rounded-lg px-3 py-2 text-sm bg-white/85 backdrop-blur shadow-sm hover:bg-white"
                onClick={() => setAdjusting(a => !a)}
              >
                {adjusting ? 'Done' : 'Adjust'}
              </button>
              {adjusting && (
                <button
                  className="rounded-lg px-3 py-2 text-sm bg-black text-white shadow-sm"
                  onClick={async () => {
                    try {
                      await updCover.mutateAsync({
                        id: d.id,
                        coverUrl: d.coverUrl!,
                        coverFocalX: Math.round(focalX),
                        coverFocalY: Math.round(focalY),
                      } as any)
                      setAdjusting(false)
                    } catch (e) {
                      alert((e as any)?.message || 'Failed to save position')
                    }
                  }}
                >
                  Save position
                </button>
              )}
              <label className="inline-flex items-center gap-2 rounded-lg bg-black text-white px-3 py-2 text-sm cursor-pointer shadow-sm hover:opacity-90">
                <input type="file" accept="image/*" className="hidden" onChange={onPickCover} disabled={busy} />
                {busy ? 'Uploading…' : 'Change cover'}
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Crew section */}
        <section className="rounded-2xl p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
          <h2 className="font-semibold">Crew</h2>
          <p className="text-sm text-neutral-600 mt-1">
            Manage your team. Add, edit, and assign crew members for your callsheets.
          </p>
          <div className="mt-3 flex gap-2">
            {/* If you have a dedicated crew route, replace the href below */}
            <Link href="/projects" className="rounded-lg px-3 py-1.5 text-sm bg-neutral-100 hover:bg-neutral-200 transition">
              Go to crew
            </Link>
          </div>
        </section>

        {/* Callsheets section */}
        <section className="rounded-2xl p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
          <h2 className="font-semibold">Callsheets</h2>
          <p className="text-sm text-neutral-600 mt-1">
            Create a new callsheet or view all existing callsheets.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className="rounded-lg bg-black text-white px-3 py-1.5 text-sm disabled:opacity-50"
              onClick={() => createProject.mutate({ name: 'Untitled Callsheet' })}
              disabled={createProject.isPending}
            >
              {createProject.isPending ? 'Creating…' : 'Create new callsheet'}
            </button>
            <Link href="/projects" className="rounded-lg px-3 py-1.5 text-sm bg-neutral-100 hover:bg-neutral-200 transition">
              View all callsheets
            </Link>
          </div>

          {/* Show linked callsheets (if any) */}
          {d.callsheets.length > 0 && (
            <div className="mt-4">
              <div className="text-xs uppercase tracking-wide text-neutral-500 mb-1">Linked</div>
              <ul className="space-y-1">
                {d.callsheets.map(cs => (
                  <li key={cs.project.id} className="text-sm">
                    <Link href={`/projects/${cs.project.id}`} className="hover:underline">
                      {cs.project.name || cs.project.id}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}