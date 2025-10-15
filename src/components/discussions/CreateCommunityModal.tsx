'use client'
import { useState } from 'react'
import ImagePicker from './ImagePicker'

export default function CreateCommunityModal({
  open,
  onClose,
  onCreate,
  loadAssets,
  uploadImage,
}: {
  open: boolean
  onClose: () => void
  onCreate: (data: {
    name: string
    slug?: string
    topic?: string
    tags: string[]
    avatar?: { id: string; url: string } | null
    cover?: { id: string; url: string } | null
  }) => Promise<void>
  loadAssets?: () => Promise<{ id: string; url: string }[]>
  uploadImage?: (file: File) => Promise<{ id: string; url: string }>
}) {
  const [name, setName] = useState('')
  const [topic, setTopic] = useState('')
  const [tags, setTags] = useState('')
  const [avatar, setAvatar] = useState<{ id: string; url: string } | null>(null)
  const [cover, setCover] = useState<{ id: string; url: string } | null>(null)
  const [busy, setBusy] = useState(false)

  if (!open) return null

  async function handleCreate() {
    if (!name.trim()) return
    setBusy(true)
    try {
      await onCreate({
        name: name.trim(),
        topic: topic.trim() || undefined,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        avatar,
        cover,
      })
      onClose()
      setName(''); setTopic(''); setTags(''); setAvatar(null); setCover(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4">
      <div className="w-full max-w-lg rounded-lg border bg-white p-4 text-sm shadow-xl">
        <div className="flex items-center justify-between">
          <div className="text-base font-semibold">Create community</div>
          <button onClick={onClose} className="rounded px-2 py-1 hover:bg-neutral-50">Close</button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name *"
            className="rounded-md border px-3 py-1.5 text-sm"
          />
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (optional)"
            className="rounded-md border px-3 py-1.5 text-sm"
          />
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma separated)"
            className="rounded-md border px-3 py-1.5 text-sm"
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-md border p-3">
              <ImagePicker
                title="Avatar"
                multiple={false}
                onChange={(arr) => setAvatar(arr[0] ?? null)}
                onRequestAssets={loadAssets}
                onUpload={uploadImage}
              />
            </div>
            <div className="rounded-md border p-3">
              <ImagePicker
                title="Cover"
                multiple={false}
                onChange={(arr) => setCover(arr[0] ?? null)}
                onRequestAssets={loadAssets}
                onUpload={uploadImage}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-neutral-50">
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={busy || !name.trim()}
            className="rounded-md bg-black px-3 py-1.5 text-sm text-white disabled:opacity-60"
          >
            {busy ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  )
}