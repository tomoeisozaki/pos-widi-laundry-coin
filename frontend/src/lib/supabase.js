import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  // Gagal cepat dengan pesan jelas, bukan error createClient yang membingungkan saat deploy.
  throw new Error('VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diset di environment build.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
