import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { AuthContext, type Profile } from './AuthContext'

async function fetchProfile(
  userId: string,
): Promise<{ profile: Profile | null; failed: boolean }> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, wilaya, role')
    .eq('id', userId)
    .maybeSingle()
  if (error) return { profile: null, failed: true }
  return { profile: data as Profile | null, failed: false }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [fetchedFor, setFetchedFor] = useState<string | null>(null)
    const [profileFailed, setProfileFailed] = useState(false)

  // 1) Follow the login session
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // 2) Load the profile of the logged-in user
  const userId = session?.user.id
    useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchProfile(userId).then((r) => {
      if (cancelled) return
      setProfile(r.profile)
      setProfileFailed(r.failed)
      setFetchedFor(userId)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  async function refreshProfile() {
    if (!userId) return
    const r = await fetchProfile(userId)
    setProfileFailed(r.failed)
    if (r.profile) setProfile(r.profile)
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  const loading = !authReady || (userId !== undefined && fetchedFor !== userId)

  return (
    <AuthContext.Provider
      value={{
        session,
        profile: userId ? profile : null,
        profileFailed: userId ? profileFailed : false,
        loading,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}