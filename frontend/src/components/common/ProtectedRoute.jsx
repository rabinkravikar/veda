import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { isAuthenticated, user, authChecked } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!authChecked) {
    return <div className="flex min-h-[40vh] items-center justify-center p-6 text-sm text-earth-700" role="status" aria-live="polite">Checking your sign-in session…</div>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard/user" replace />;
  }

  return children;
}
