'use client'
import { useEffect, useRef, useState } from 'react'
import { Images, Upload } from 'lucide-react'

type Asset = { id: string; url: string; alt?: string }

export default function ImagePicker({
  title = 'Choose image',
  multiple = false,
  myAssets = [],
  onRequestAssets, // optional lazy fetch
  onUpload,        // called when a file is chosen; return uploaded Asset
  onChange,        // returns selected assets (1..n)
  initialSelected = [],
}: {
  title?: string
  multiple?: boolean
  myAssets?: Asset[]
  onRequestAssets?: () => Promise<Asset[]>
  onUpload?: (file: File) => Promise<Asset>
  onChange?: (assets: Asset[]) => void
  initialSelected?: Asset[]
}) {
  const [tab, setTab] = useState<'upload' | 'mine'>('mine')
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [assets, setAssets] = useState<Asset[]>(myAssets)
  const [selected, setSelected] = useState<Asset[]>(initialSelected)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (assets.length === 0 && onRequestAssets) {
      ;(async () => {
        try {
          setBusy(true)
          const a = await onRequestAssets()
          setAssets(a)
        } finally {
          setBusy(false)
        }
      })()
    }
  }, [assets.length, onRequestAssets])

  useEffect(() => {
    onChange?.(selected)
  }, [selected, onChange])

  function togglePick(a: Asset) {
    if (!multiple) return setSelected([a])
    setSelected((prev) =>
      prev.some((x) => x.id === a.id) ? prev.filter((x) => x.id !== a.id) : [...prev, a]
    )
  }

  async function handleUpload(files: FileList | null) {
    if (!files?.[0] || !onUpload) return
    setBusy(true)
    try {
      const created = await onUpload(files[0])
      setAssets((cur) => [created, ...cur])
      setSelected(multiple ? (s) => [created, ...(Array.isArray(s) ? s : [])] : [created])
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="text-sm">
      <div className="mb-2 font-medium">{title}</div>

      <div className="mb-2 inline-flex rounded-md border bg-white p-0.5 text-xs">
        <button
          className={`rounded px-2 py-1 ${tab === 'mine' ? 'bg-neutral-100' : ''}`}
          onClick={() => setTab('mine')}
        >
          <Images size={14} className="inline -mt-0.5 mr-1" /> From your posts
        </button>
        <button
          className={`rounded px-2 py-1 ${tab === 'upload' ? 'bg-neutral-100' : ''}`}
          onClick={() => setTab('upload')}
        >
          <Upload size={14} className="inline -mt-0.5 mr-1" /> Upload
        </button>
      </div>

      {tab === 'upload' ? (
        <div className="rounded-md border p-3">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleUpload(e.target.files)}
            className="block w-full text-xs"
          />
          {busy && <div className="mt-2 text-xs text-neutral-500">Uploading…</div>}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {assets.map((a) => {
            const isSel = selected.some((x) => x.id === a.id)
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => togglePick(a)}
                className={`relative aspect-square overflow-hidden rounded-md border ${
                  isSel ? 'ring-2 ring-black' : ''
                }`}
                title={a.alt || ''}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt="" className="h-full w-full object-cover" />
              </button>
            )
          })}
          {!assets.length && !busy && (
            <div className="col-span-3 text-center text-xs text-neutral-500">
              No images found in your posts.
            </div>
          )}
        </div>
      )}
    </div>
  )
}