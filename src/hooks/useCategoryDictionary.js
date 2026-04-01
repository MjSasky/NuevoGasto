import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';

export const useCategoryDictionary = (userId) => {
    const [categoryDictionary, setCategoryDictionary] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!userId) {
            setCategoryDictionary({});
            setLoading(false);
            return;
        }

        const dictionaryRef = doc(db, `users/${userId}/settings`, 'categoryDictionary');

        const unsubscribe = onSnapshot(dictionaryRef, (docSnap) => {
            if (docSnap.exists()) {
                setCategoryDictionary(docSnap.data());
            } else {
                setCategoryDictionary({});
            }
            setLoading(false);
        }, (err) => {
            console.error("Failed to fetch category dictionary:", err);
            setLoading(false);
        });

        // Cleanup subscription on unmount or user change
        return () => unsubscribe();
    }, [userId]);

    return { categoryDictionary, loading };
};
