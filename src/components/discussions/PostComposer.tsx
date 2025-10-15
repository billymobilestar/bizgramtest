'use client'
import { useState } from 'react'
import ImagePicker from './ImagePicker'

type Community = { id: string; name: string; slug: string }
type Asset = { id: string; url: string }

export default function PostComposer({
  communities = [],
  onSubmit,
  loadAssets,
  uploadImage,
  compact = false,
}: {
  communities?: Community[]
  onSubmit: (data: {
    title: string
    text?: string
    link?: string
    tags: string[]
    communityId?: string | null // null => Universe
    attachments: Asset[]
  }) => Promise<void>
  loadAssets?: () => Promise<Asset[]>
  uploadImage?: (file: File) => Promise<Asset>
  compact?: boolean
}) {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [link, setLink] = useState('')
  const [tags, setTags] = useState('')
  const [communityId, setCommunityId] = useState<string | 'universe'>('universe')
  const [attachments, setAttachments] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)

  async function handlePost() {
    if (!title.trim()) return
    setBusy(true)
    try {
      await onSubmit({
        title: title.trim(),
        text: text.trim() || undefined,
        link: link.trim() || undefined,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        communityId: communityId === 'universe' ? null : communityId,
        attachments,
      })
      setTitle(''); setText(''); setLink(''); setTags(''); setCommunityId('universe'); setAttachments([])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`rounded-lg border bg-white p-3 ${compact ? '' : 'md:p-4'} text-sm`}>
      <div className="grid grid-cols-1 gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Post title *"
          className="rounded-md border px-3 py-1.5 text-sm"
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={compact ? 3 : 4}
          placeholder="Write something (optional)…"
          className="rounded-md border px-3 py-1.5 text-sm"
        />
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Link (optional)"
          className="rounded-md border px-3 py-1.5 text-sm"
        />
        <input
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="Tags (comma separated)"
          className="rounded-md border px-3 py-1.5 text-sm"
        />

        <div className="flex items-center gap-2">
          <select
            value={communityId}
            onChange={(e) => setCommunityId(e.target.value)}
            className="rounded-md border px-2 py-1.5 text-sm"
          >
            <option value="universe">Post to Universe</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="rounded-md border p-2">
          <ImagePicker
            title="Attachments"
            multiple
            onChange={setAttachments}
            onRequestAssets={loadAssets}
            onUpload={uploadImage}
          />
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <button
          onClick={handlePost}
          disabled={busy || !title.trim()}
          className="rounded-md bg-black px-3 py-1.5 text-sm text-white disabled:opacity-60"
        >
          {busy ? 'Posting…' : 'Post'}
        </button>
      </div>
    </div>
  )
}