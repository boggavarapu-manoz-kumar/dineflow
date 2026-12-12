import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { ToastProvider } from './ToastProvider';
import { AuthProvider } from './AuthProvider';
import { TenantBranchProvider } from './TenantBranchProvider';
import { NotificationCenterProvider } from '@/features/notifications/NotificationCenterContext';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export const AppProviders: React.FC<{
  children: React.ReactNode;
  skipInitialRefresh?: boolean;
}> = ({ children, skipInitialRefresh = false }) => {
  const [queryClient] = useState(createQueryClient);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider skipInitialRefresh={skipInitialRefresh}>
              <TenantBranchProvider>
                <NotificationCenterProvider>{children}</NotificationCenterProvider>
              </TenantBranchProvider>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
};
