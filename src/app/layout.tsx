import './globals.css'
import type { Metadata } from 'next'
import { ClerkProvider } from '@clerk/nextjs'
import Providers from './providers'
import AppHeader from '@/components/AppHeader'   // <- top-level import
import Sidebar from '@/components/Sidebar'
import OnboardingGate from './OnboardingGate'

export const metadata: Metadata = {
  title: 'BizGram',
  description: 'Creators. Services. Local-first.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="min-h-dvh bg-white dark:bg-black">
          <Providers>
            <OnboardingGate />
            {/* Mobile top bar only */}
            <div className="sm:hidden">
              <AppHeader />
            </div>

            {/* Persistent left sidebar on sm+ */}
            <div className="min-h-svh sm:grid sm:grid-cols-[280px_1fr]">
              {/* Sidebar: pinned and inert on sm+ */}
              <aside className="hidden sm:block sticky top-0 h-svh overflow-hidden overscroll-contain touch-none select-none">
                <Sidebar />
              </aside>

              {/* Main: the only scrollable area */}
              <main className="h-svh overflow-y-auto overscroll-y-contain px-4 py-4 sm:px-6">
                {children}
              </main>
            </div>
          </Providers>
        </body>
      </html>
    </ClerkProvider>
  )
}
