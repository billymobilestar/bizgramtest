'use client'
import { api } from '@/app/providers'
import { Calendar } from 'lucide-react'

function fmtRange(s: string, e?: string | null, current?: boolean) {
  const sd = new Date(s)
  const ed = e ? new Date(e) : null
  const opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short' }
  const left = new Intl.DateTimeFormat(undefined, opts).format(sd)
  const right = current ? 'Present' : ed ? new Intl.DateTimeFormat(undefined, opts).format(ed) : ''
  return right ? `${left} — ${right}` : left
}

export default function ExperienceSection({ handle }: { handle: string }) {
  const { data, isLoading } = api.experience.listByHandle.useQuery({ handle })
  if (isLoading) return null

  if (!data?.length) {
    return (
      <section className="rounded-md bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
        <h2 className="text-base font-semibold tracking-tight mb-1">Work history</h2>
        <p className="text-sm text-neutral-500 italic">No work experience added yet.</p>
      </section>
    )
  }

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold tracking-tight">Work history</h2>
      <ul className="space-y-3">
        {data.map((x) => (
          <li
            key={x.id}
            className="rounded-md bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-neutral-900">{x.role}</div>
                <div className="text-sm text-neutral-700">{x.company}{x.location ? ` · ${x.location}` : ''}</div>
                <div className="mt-1 flex items-center gap-1 text-[12px] text-neutral-500">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{fmtRange(String(x.startDate), x.endDate ? String(x.endDate) : null, x.current)}</span>
                </div>
              </div>
            </div>

            {x.description && (
              <p className="mt-2 text-[13px] leading-snug text-neutral-800 whitespace-pre-wrap">
                {x.description}
              </p>
            )}

            {(x.tags?.length || x.links?.length) ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {x.tags?.map((t) => (
                  <span key={t} className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px]">{t}</span>
                ))}
                {x.links?.map((u) => (
                  <a
                    key={u}
                    href={u}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-neutral-50 px-2 py-0.5 text-[11px] underline decoration-neutral-300 hover:bg-neutral-100"
                  >
                    Link
                  </a>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}