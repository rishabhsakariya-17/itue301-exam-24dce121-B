import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({
  children,
  allowedRoles,
  unauthorizedRedirect = '/my-appointments'
}) {
  const { user, token, role } = useAuth();

  if (!token || !user) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={unauthorizedRedirect} replace />;
  }

  return children;
}
