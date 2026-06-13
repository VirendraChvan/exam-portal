import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';

interface ProtectedRouteProps {
  children: React.ReactNode;
  roles: string[];
}

export default function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { token, userType } = useSelector((s: RootState) => s.auth);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login-user" state={{ from: location }} replace />;
  }

  if (userType && !roles.includes(userType)) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children}</>;
}
