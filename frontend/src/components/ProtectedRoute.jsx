import { Navigate } from 'react-router-dom';
import AppShell from './AppShell';
import { homeForRole } from '../lib/authRole';

export default function ProtectedRoute({ session, authLoading, onLogout, staff, allow, children }) {
  if (authLoading) return null;
  const user = session?.user;
  if (!user) return <Navigate to="/login" replace />;
  if (allow && !allow.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return (
    <AppShell user={user} onLogout={onLogout} staff={staff}>
      {children}
    </AppShell>
  );
}
