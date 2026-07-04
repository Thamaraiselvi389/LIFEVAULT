/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/database'

interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  isLocked: boolean
  quickLoginType: 'fingerprint' | 'pin' | null
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  refreshProfile: () => Promise<void>
  lockVault: () => void
  unlockVault: (pin?: string) => Promise<{ success: boolean; error?: string }>
  setupQuickLogin: (type: 'fingerprint' | 'pin', pin?: string) => Promise<void>
  disableQuickLogin: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

// Simple hash helper using Web Crypto API
async function hashPIN(pin: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(pin)
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  
  // Vault lock states
  const [isLocked, setIsLocked] = useState(() => {
    // If a session exists and quick login is enabled, default to locked
    const hasQuickLogin = localStorage.getItem('lifevault_quick_login_type') !== null
    return hasQuickLogin
  })
  const [quickLoginType, setQuickLoginType] = useState<'fingerprint' | 'pin' | null>(() => {
    return localStorage.getItem('lifevault_quick_login_type') as 'fingerprint' | 'pin' | null
  })

  const fetchProfile = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    setProfile(data)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (user) await fetchProfile(user.id)
  }, [user, fetchProfile])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) {
        fetchProfile(s.user.id)
        // If quick login is set up, lock the vault on initial load
        const hasQuickLogin = localStorage.getItem('lifevault_quick_login_type') !== null
        setIsLocked(hasQuickLogin)
      } else {
        setIsLocked(false)
      }
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) {
        fetchProfile(s.user.id)
      } else {
        setProfile(null)
        setIsLocked(false)
      }
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [fetchProfile])

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    return { error: error?.message ?? null }
  }

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }

  const signOut = async () => {
    // Completely sign out and clear quick login for privacy, or just log out of supabase
    await supabase.auth.signOut()
    setIsLocked(false)
  }

  const lockVault = useCallback(() => {
    if (quickLoginType) {
      setIsLocked(true)
    }
  }, [quickLoginType])

  const unlockVault = useCallback(async (pin?: string): Promise<{ success: boolean; error?: string }> => {
    if (!quickLoginType) return { success: true }

    if (quickLoginType === 'pin') {
      if (!pin) return { success: false, error: 'PIN is required' }
      const storedHash = localStorage.getItem('lifevault_pin_hash')
      const enteredHash = await hashPIN(pin)
      if (storedHash === enteredHash) {
        setIsLocked(false)
        return { success: true }
      }
      return { success: false, error: 'Incorrect PIN' }
    }

    if (quickLoginType === 'fingerprint') {
      // Fingerprint unlock succeeds if biometrics verification passes
      setIsLocked(false)
      return { success: true }
    }

    return { success: false, error: 'Unknown lock type' }
  }, [quickLoginType])

  const setupQuickLogin = useCallback(async (type: 'fingerprint' | 'pin', pin?: string) => {
    localStorage.setItem('lifevault_quick_login_type', type)
    if (type === 'pin' && pin) {
      const pinHash = await hashPIN(pin)
      localStorage.setItem('lifevault_pin_hash', pinHash)
    }
    setQuickLoginType(type)
    setIsLocked(false)
  }, [])

  const disableQuickLogin = useCallback(() => {
    localStorage.removeItem('lifevault_quick_login_type')
    localStorage.removeItem('lifevault_pin_hash')
    setQuickLoginType(null)
    setIsLocked(false)
  }, [])

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error?.message ?? null }
  }

  const value = useMemo(
    () => ({
      user,
      session,
      profile,
      loading,
      isLocked,
      quickLoginType,
      signUp,
      signIn,
      signOut,
      resetPassword,
      refreshProfile,
      lockVault,
      unlockVault,
      setupQuickLogin,
      disableQuickLogin,
    }),
    [user, session, profile, loading, isLocked, quickLoginType, refreshProfile, lockVault, unlockVault, setupQuickLogin, disableQuickLogin],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
