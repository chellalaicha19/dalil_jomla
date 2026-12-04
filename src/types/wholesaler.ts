export interface AdminWholesaler {
  id: string
  full_name: string | null
  phone: string | null
  wilaya: string | null
  created_at: string
  subscriptions: { id: string; expires_at: string }[]
}

export interface WholesalerProfile {
  id: string
  full_name: string | null
  phone: string | null
  wilaya: string | null
  created_at: string
}