import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function RouteGuard({ allowedRole, children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to={allowedRole === 'airline' ? '/login/airline' : '/login/passenger'} replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to="/access-denied" replace />;
  }

  return children;
}
