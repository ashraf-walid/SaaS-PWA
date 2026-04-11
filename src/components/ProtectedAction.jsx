'use client';

/**
 * ProtectedAction.jsx
 * ===================
 * Conditionally renders children based on the current user's permissions.
 *
 * Uses the UserContext to check if the logged-in user's role allows
 * the specified action on the specified resource.
 *
 * @prop {string}    resource  - Resource key (e.g. 'sales', 'users')
 * @prop {string}    action    - Action string (e.g. 'delete', 'create')
 * @prop {ReactNode} children  - Content to render if allowed
 * @prop {ReactNode} [fallback] - Optional content to render if NOT allowed (default: null)
 *
 * @example — Hide a button entirely
 *   <ProtectedAction resource="users" action="create">
 *     <Button>إضافة مستخدم</Button>
 *   </ProtectedAction>
 *
 * @example — Show a placeholder instead
 *   <ProtectedAction resource="sales" action="delete" fallback={<span>—</span>}>
 *     <DeleteButton />
 *   </ProtectedAction>
 */

import { useUser } from '@/app/contexts/UserContext';

export default function ProtectedAction({ resource, action, children, fallback = null }) {
    const { can, isUserLoading } = useUser();

    // While session is being restored, render nothing to avoid flicker
    if (isUserLoading) return null;

    if (!can(resource, action)) {
        return fallback;
    }

    return children;
}
