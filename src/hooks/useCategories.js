import { useState, useEffect } from 'react';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';

export const useCategories = (userId) => {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!userId) {
            setCategories([]);
            setLoading(false);
            return;
        }

        const q = query(collection(db, `users/${userId}/categories`));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const cats = [];
            snapshot.forEach((doc) => {
                cats.push({ id: doc.id, ...doc.data() });
            });
            setCategories(cats);
            setLoading(false);
        }, (err) => {
            console.error("Failed to fetch categories:", err);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [userId]);

    return { categories, loading };
};
