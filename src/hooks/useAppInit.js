import { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';

export function useAppInit() {
    // Instead of a blocking "loading" text status, we expose explicit states
    const [user, setUser] = useState(() => {
        if (auth.currentUser) return auth.currentUser;
        try {
            const cached = localStorage.getItem('finance_offline_user');
            return cached ? JSON.parse(cached) : null;
        } catch (e) {
            return null;
        }
    });
    const [authReady, setAuthReady] = useState(false);
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const hasResolvedRef = useRef(false);

    useEffect(() => {
        // Track online status
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    useEffect(() => {
        // Sync resolver. If iOS wakes up with auth already in memory,
        // we can instantly mark authReady before the listener even fires.
        const checkImmediateAuth = () => {
            if (auth.currentUser && !hasResolvedRef.current) {
                setUser(auth.currentUser);
                setAuthReady(true);
                hasResolvedRef.current = true;
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                checkImmediateAuth();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        checkImmediateAuth();

        const unsubscribe = onAuthStateChanged(
            auth,
            (currentUser) => {
                setUser(currentUser);
                if (currentUser) {
                    localStorage.setItem('finance_offline_user', JSON.stringify({
                        displayName: currentUser.displayName,
                        photoURL: currentUser.photoURL
                    }));
                } else {
                    localStorage.removeItem('finance_offline_user');
                }

                if (!hasResolvedRef.current) {
                    setAuthReady(true);
                    hasResolvedRef.current = true;
                }
            },
            (error) => {
                console.error("Auth listen error:", error);
                if (!hasResolvedRef.current) {
                    // Even on error, we must unblock the app. User will be null.
                    setAuthReady(true);
                    hasResolvedRef.current = true;
                }
            }
        );

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            unsubscribe();
        };
    }, []);

    return { user, authReady, isOnline };
}
