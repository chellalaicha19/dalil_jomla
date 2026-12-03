import { supabase } from './supabase'

export interface ProfileInput {
  full_name: string
  phone: string
  wilaya: string
}

export async function updateMyProfile(input: ProfileInput): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession()
  const uid = sessionData.session?.user.id
  if (!uid) throw new Error('not authenticated')

  const { data, error } = await supabase
    .from('profiles')
    .update(input)
    .eq('id', uid)
    .select('id')
  if (error) {
    if (error.code === '23505') throw new Error('PHONE_USED')
    throw error
  }
  // RLS refuses silently (0 rows) when the policy does not match
  if (!data || data.length === 0) throw new Error('NOT_UPDATED')
}