export type OrderStatus = 'pending' | 'approved' | 'rejected'
export type PaymentMethod = 'ccp' | 'cash'

export interface Order {
  id: string
  reference: string
  user_id: string
  portfolio_id: string
  months: number
  amount_da: number
  payment_method: PaymentMethod
  transaction_number: string | null
  receipt_path: string | null
  status: OrderStatus
  rejection_reason: string | null
  created_at: string
  reviewed_at: string | null
    access_ends_at: string | null
}

export interface OrderWithPortfolio extends Order {
  portfolios: { name: string } | null
}

export interface CreatedOrder {
  order_id: string
  order_reference: string
  order_amount: number
}

export interface PaymentSettings {
  ccp_holder: string | null
  ccp_account: string | null
  ccp_key: string | null
  rip: string | null
  ccp_note: string | null
  cash_note: string | null
}
export interface MySubscription {
  id: string
  user_id: string
  portfolio_id: string
  expires_at: string
  created_at: string
  portfolios: { name: string } | null
}
export interface AdminOrder extends Order {
  portfolios: { name: string } | null
  profiles: {
    full_name: string | null
    phone: string | null
    wilaya: string | null
  } | null
}

export interface AdminSubscription {
  id: string
  user_id: string
  portfolio_id: string
  expires_at: string
  created_at: string
  profiles: {
    full_name: string | null
    phone: string | null
    wilaya: string | null
  } | null
  portfolios: { name: string } | null
}