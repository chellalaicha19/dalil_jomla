export interface Contact {
  id: string
  portfolio_id: string
  shop_name: string | null
  owner_name: string | null
  phone: string
  phone2: string | null
  wilaya: string | null
  daira: string | null
  commune: string | null
  address: string | null
  maps_url: string | null
  latitude: number | null
  longitude: number | null
  last_verified_at: string | null
  is_complete: boolean
  description: string | null
  email: string | null
  facebook_url: string | null
  instagram_url: string | null
}

export interface NewContactInput {
  shop_name: string | null
  owner_name: string | null
  phone: string
  phone2: string | null
  wilaya: string | null
  commune: string | null
  address: string | null
  maps_url: string | null
  description?: string | null
  email?: string | null
  facebook_url?: string | null
  instagram_url?: string | null
}