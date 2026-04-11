'use client';

/**
 * ProtectedRoute.jsx
 * ==================
 * Guards an entire page/section from unauthorized access.
 *
 * Unlike ProtectedAction (which hides a single element), this component
 * redirects or shows a "403 Forbidden" screen if the user lacks the
 * required permission to view the page at all.
 *
 * @prop {string}    resource     - Resource key (e.g. 'reports', 'users')
 * @prop {string}    action       - Required action, default: 'view'
 * @prop {ReactNode} children     - Page content to render if allowed
 * @prop {string}    [redirectTo] - Path to redirect to if not allowed (default: '/dashboard')
 *
 * @example — In a page component
 *   export default function UsersPage() {
 *     return (
 *       <ProtectedRoute resource="users" action="view">
 *         <UsersManagement />
 *       </ProtectedRoute>
 *     );
 *   }
 */

import { useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useUser } from '@/app/contexts/UserContext';
import { useLocale } from 'next-intl';

export default function ProtectedRoute({
    resource,
    action = 'view',
    children,
    redirectTo = '/dashboard',
}) {
    const { can, isUserLoading, currentUser } = useUser();
    const router = useRouter();
    const locale = useLocale();

    const isAllowed = !isUserLoading && currentUser && can(resource, action);

    useEffect(() => {
        if (!isUserLoading && !isAllowed) {
            router.replace(redirectTo);
        }
    }, [isUserLoading, isAllowed, router, redirectTo]);

    // Loading state
    if (isUserLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
        );
    }

    // Not logged in → redirect handled by useEffect, render nothing
    if (!currentUser) return null;

    // Forbidden
    if (!isAllowed) {
        return (
            <div
                className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center p-8"
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
            >
                <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-8 h-8 text-red-500"
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                    >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                    </svg>
                </div>
                <h2 className="text-xl font-bold text-foreground">غير مصرح بالوصول</h2>
                <p className="text-muted-foreground text-sm max-w-sm">
                    ليس لديك صلاحية لعرض هذه الصفحة. تواصل مع المدير إذا كنت تعتقد أن هذا خطأ.
                </p>
            </div>
        );
    }

    return children;
}
