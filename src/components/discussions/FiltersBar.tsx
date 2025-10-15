'use client'
import { useMemo } from 'react'
import { Search, Filter } from 'lucide-react'

export type SortKey = 'new' | 'top' | 'active'
export default function FiltersBar({
  query,
  onQuery,
  tags = [],
  activeTags = [],
  onToggleTag,
  sort = 'new',
  onSort,
  className,
}: {
  query: string
  onQuery: (q: string) => void
  tags?: string[]
  activeTags?: string[]
  onToggleTag?: (tag: string) => void
  sort?: SortKey
  onSort?: (s: SortKey) => void
  className?: string
}) {
  const options: { key: SortKey; label: string }[] = useMemo(
    () => [
      { key: 'new', label: 'New' },
      { key: 'top', label: 'Top' },
      { key: 'active', label: 'Active' },
    ],
    []
  )

  return (
    <div className={`flex flex-col gap-2 ${className || ''}`}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search topics, tags, users…"
            className="w-full rounded-md border px-7 py-1.5 text-sm"
          />
        </div>

        <div className="relative">
          <Filter className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-neutral-400" />
          <select
            value={sort}
            onChange={(e) => onSort?.(e.target.value as SortKey)}
            className="rounded-md border pl-7 pr-2 py-1.5 text-sm"
            aria-label="Sort"
          >
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!!tags.length && (
        <div className="flex flex-wrap gap-1">
          {tags.map((t) => {
            const active = activeTags.includes(t)
            return (
              <button
                key={t}
                onClick={() => onToggleTag?.(t)}
                className={`rounded-full border px-2 py-0.5 text-xs ${
                  active ? 'bg-neutral-200' : 'hover:bg-neutral-50'
                }`}
              >
                #{t}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}