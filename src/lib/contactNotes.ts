import { supabase } from './supabase'

/** Admin-only note of a contact ('' when there is none). */
export async function getContactNote(contactId: string): Promise<string> {
  const { data, error } = await supabase
    .from('contact_admin_notes')
    .select('notes')
    .eq('contact_id', contactId)
    .maybeSingle()
  if (error) throw error
  return (data as { notes: string } | null)?.notes ?? ''
}

/** Saves the note; an empty text removes it. */
export async function saveContactNote(contactId: string, notes: string): Promise<void> {
  const text = notes.trim()
  if (text === '') {
    const { error } = await supabase
      .from('contact_admin_notes')
      .delete()
      .eq('contact_id', contactId)
    if (error) throw error
    return
  }
  const { error } = await supabase
    .from('contact_admin_notes')
    .upsert(
      { contact_id: contactId, notes: text, updated_at: new Date().toISOString() },
      { onConflict: 'contact_id' },
    )
  if (error) throw error
}