import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { LavenderBackdrop } from '@/components/layout/LavenderBackdrop';
import { useAuthStore } from '@/stores/authStore';
import type { UserRole } from '@/types/user';

interface ProtectedRouteProps {
  children: ReactNode;
  requireOnboarding?: boolean;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({
  children,
  requireOnboarding = true,
  allowedRoles,
}: ProtectedRouteProps) {
  const { firebaseUser, profile, role, loading } = useAuthStore();

  if (loading) {
    return (
      <LavenderBackdrop>
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-primary-dark">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium">Loading your Health Mate workspace...</p>
        </div>
      </LavenderBackdrop>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/" replace />;
  }

  if (requireOnboarding && !profile?.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/home" replace />;
  }

  return <>{children}</>;
}
