import { ReactNode, useState } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import MeshBackground from '../mesh/MeshBackground'
import ToastContainer from '../ui/Toast'

interface AppLayoutProps {
  children: ReactNode
  userName?: string
}

export default function AppLayout({ children, userName }: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="relative min-h-screen">
      <MeshBackground />

      <Sidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      {/* Main content — offset by sidebar width on desktop */}
      <div className="relative z-10 lg:pl-16">
        <Header
          userName={userName}
          onMenuClick={() => setMobileOpen(true)}
        />

        <main className="px-4 pb-8 lg:px-6">
          {children}
        </main>
      </div>

      <ToastContainer />
    </div>
  )
}
