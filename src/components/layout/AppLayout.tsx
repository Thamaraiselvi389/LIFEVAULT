import { useState, useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Toaster } from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { QuickLoginSetup } from '@/components/ui/QuickLoginSetup'
import { useAuth } from '@/contexts/AuthContext'

export function AppLayout() {
  const { quickLoginType } = useAuth()
  const [showSetup, setShowSetup] = useState(false)

  useEffect(() => {
    const skipped = localStorage.getItem('lifevault_quick_login_setup_skipped') === 'true'
    if (!quickLoginType && !skipped) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowSetup(true)
    }
  }, [quickLoginType])

  const handleComplete = () => {
    setShowSetup(false)
  }

  const handleCancel = () => {
    localStorage.setItem('lifevault_quick_login_setup_skipped', 'true')
    setShowSetup(false)
  }

  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="min-h-screen lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-8 pt-16 lg:px-8 lg:pt-8">
          <Outlet />
        </div>
      </main>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'glass !bg-white/90 dark:!bg-slate-900/90 !text-slate-900 dark:!text-white',
        }}
      />

      <Modal open={showSetup} onClose={handleCancel} title="Quick Login Setup" size="sm">
        <QuickLoginSetup onComplete={handleComplete} onCancel={handleCancel} />
      </Modal>
    </div>
  )
}
