// src/app/discussions/page.tsx
import Client from './client'

export const metadata = { title: 'Discussions • BizGram' }

export default function DiscussionsPage() {
  // Server component wrapper — renders a client shell that has tabs:
  // Universe | Communities. This keeps metadata working (server-only)
  // while letting the inner component manage state.
  return (
    <main>
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        <Client />
      </div>
    </main>
  )
}