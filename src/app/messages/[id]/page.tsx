import ThreadsList from '../threads'
import ThreadClient from './client'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    // Give the whole page a viewport height and prevent outer scrolling
    <main className="fixed inset-0 overflow-hidden px-2 sm:px-3 py-2 lg:left-[72px] xl:left-[260px]">
      {/* The grid itself must be allowed to shrink; make it full-height */}
      <div className="mx-auto max-w-7xl h-full min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_260px] gap-2">
        {/* LEFT: conversations list */}
        <aside className="hidden lg:flex flex-col min-h-0 min-w-0 bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="p-2 sm:p-3 shrink-0">
            <h2 className="text-sm font-semibold">Chats</h2>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ThreadsList selectedId={id} />
          </div>
        </aside>

        {/* MIDDLE: active conversation */}
        <section className="min-h-0 min-w-0 h-full bg-white rounded-2xl shadow-sm overflow-hidden flex flex-col">
          <ThreadClient id={id} />
        </section>

        {/* RIGHT: details (XL+) */}
        <aside className="hidden xl:flex flex-col min-h-0 min-w-0 bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="p-3 shrink-0">
            <h2 className="text-sm font-semibold">Details</h2>
            <p className="text-xs text-neutral-500">Profile & shared items</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 text-sm text-neutral-600 space-y-3">
            <div className="rounded-xl bg-neutral-50 p-3">
              We’ll show the participant’s profile and shared links/photos/posts here.
            </div>
          </div>
        </aside>
      </div>
    </main>
  )
}