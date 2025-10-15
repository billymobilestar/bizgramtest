'use client'

import { useMemo, useState, useRef } from 'react'
import { api } from '@/app/providers'
import { createClient } from '@supabase/supabase-js'

type Kind = 'TEXT' | 'PHOTO' | 'POLL'

export default function OpinionComposer() {
  const [kind, setKind] = useState<Kind>('TEXT')
  const [text, setText] = useState('')
  const [photoUrl, setPhotoUrl] = useState('') // keep simple: paste URL for now
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [uploading, setUploading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const utils = api.useUtils()
  const create = api.opinions.create.useMutation({
    onSuccess: () => {
      setText(''); setPhotoUrl(''); setPollOptions(['', ''])
      utils.opinions.listNew.invalidate().catch(() => {})
      utils.opinions.listTrending.invalidate().catch(() => {})
      utils.opinions.listHot.invalidate().catch(() => {})
    },
    onError: (e) => alert(String((e as any)?.message || 'Failed to post')),
  })

  const canSubmit = useMemo(() => {
    if (kind === 'TEXT') return text.trim().length > 0
    if (kind === 'PHOTO') return !!photoUrl || text.trim().length > 0
    if (kind === 'POLL') return pollOptions.filter(o => o.trim().length).length >= 2
    return false
  }, [kind, text, photoUrl, pollOptions])

  async function uploadImage(file: File) {
    setUploading(true)
    setPreviewUrl('')
    try {
      const contentType = file.type || 'application/octet-stream'
      // Ask backend for a signed upload target (Supabase signed upload URL token)
      const res = await fetch('/api/storage/signed-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, contentType, folder: 'opinions' }),
      })
      if (!res.ok) throw new Error('Failed to get upload URL')
      const { path, token, publicUrl } = await res.json()

      // Client-side upload to the signed URL using Supabase JS (requires public env keys)
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
      const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
      if (!supabaseUrl || !supabaseAnon) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY')
      const supabase = createClient(supabaseUrl, supabaseAnon)

      const { error } = await supabase.storage.from('public').uploadToSignedUrl(path, token, file, { contentType })
      if (error) throw error

      // Use the public URL in the opinion
      setPhotoUrl(publicUrl)
      // Preview immediately
      const local = URL.createObjectURL(file)
      setPreviewUrl(local)
    } catch (e) {
      alert((e as Error).message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="flex gap-2 mb-3">
        <button onClick={() => setKind('TEXT')} className={`px-3 py-1.5 rounded-md hover:bg-neutral-100 ${kind === 'TEXT' ? 'bg-black text-white' : ''}`}>Text</button>
        <button onClick={() => setKind('PHOTO')} className={`px-3 py-1.5 rounded-md hover:bg-neutral-100 ${kind === 'PHOTO' ? 'bg-black text-white' : ''}`}>Photo</button>
        <button onClick={() => setKind('POLL')} className={`px-3 py-1.5 rounded-md hover:bg-neutral-100 ${kind === 'POLL' ? 'bg-black text-white' : ''}`}>Poll</button>
      </div>

      {kind !== 'PHOTO' && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'TEXT' ? 'Ask your question…' : 'Add an optional caption…'}
          className="w-full rounded border px-3 py-2 min-h-[80px]"
        />
      )}

      {kind === 'PHOTO' && (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) uploadImage(f)
              }}
              className="block text-sm"
            />
            {uploading && <span className="text-sm text-neutral-500">Uploading…</span>}
          </div>
          { (previewUrl || photoUrl) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl || photoUrl}
              alt="Preview"
              className="mt-2 h-32 w-32 object-cover rounded-lg"
            />
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Optional caption"
            className="w-full rounded border px-3 py-2 min-h-[60px]"
          />
        </div>
      )}

      {kind === 'POLL' && (
        <div className="mt-2 space-y-2">
          {pollOptions.map((opt, i) => (
            <input
              key={i}
              value={opt}
              onChange={(e) => {
                const next = [...pollOptions]; next[i] = e.target.value; setPollOptions(next)
              }}
              placeholder={`Option ${i + 1}`}
              className="w-full rounded border px-3 py-2"
            />
          ))}
          <div className="flex gap-2">
            <button
              onClick={() => setPollOptions([...pollOptions, ''])}
              className="rounded border px-3 py-1.5"
            >
              + Add option
            </button>
            {pollOptions.length > 2 && (
              <button
                onClick={() => setPollOptions(pollOptions.slice(0, -1))}
                className="rounded border px-3 py-1.5"
              >
                − Remove last
              </button>
            )}
          </div>
        </div>
      )}

      <div className="pt-3 flex justify-end">
        <button
          disabled={!canSubmit || create.isPending || uploading}
          onClick={() => {
            if (kind === 'TEXT') {
              create.mutate({ kind, text: text.trim() })
            } else if (kind === 'PHOTO') {
              const assets = photoUrl ? [{ url: photoUrl }] : []
              create.mutate({ kind, text: text.trim() || undefined, assets })
            } else {
              const options = pollOptions.map(o => o.trim()).filter(Boolean)
              create.mutate({ kind, text: text.trim() || undefined, pollOptions: options })
            }
          }}
          className="rounded-lg bg-black text-white px-4 py-2 disabled:opacity-50"
        >
          {create.isPending ? 'Posting…' : 'Post anonymously'}
        </button>
      </div>
    </div>
  )
}