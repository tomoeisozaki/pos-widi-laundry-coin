const ROLE_HOME = { kasir: '/kasir', owner: '/laporan' };

// app_metadata hanya bisa diubah lewat service role/dashboard Supabase, jadi
// diprioritaskan; user_metadata hanya fallback agar tidak bisa menimpa role asli.
function roleFromMetadata(sbUser) {
  return sbUser?.app_metadata?.role || sbUser?.user_metadata?.role || '';
}

export function resolveRole(sbUser) {
  const metaRole = roleFromMetadata(sbUser);
  if (metaRole) return String(metaRole).toLowerCase() === 'owner' ? 'owner' : 'kasir';
  return sbUser?.email?.toLowerCase().includes('owner') ? 'owner' : 'kasir';
}

export function homeForRole(role) {
  return ROLE_HOME[role] || '/kasir';
}
