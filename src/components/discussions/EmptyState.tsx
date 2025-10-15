'use client'
import { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

export default function EmptyState({
  title = 'Nothing here yet',
  subtitle,
  icon,
  action,
}: {
  title?: string
  subtitle?: string
  icon?: ReactNode
  action?: ReactNode // e.g. a <button> or <Link>
}) {
  return (
    <div className="rounded-lg border bg-white p-6 text-center text-sm">
      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-neutral-50">
        {icon ?? <Inbox size={18} className="text-neutral-500" />}
      </div>
      <div className="font-medium">{title}</div>
      {subtitle && <div className="mt-1 text-neutral-500">{subtitle}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}