import { useState, useEffect } from 'react';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';

export const useSettings = (userId) => {
    const [monthStartDay, setMonthStartDay] = useState(1);
    const [trendPreference, setTrendPreference] = useState(() => localStorage.getItem('finance_trend') || 'byDay');
    const [language, setLanguage] = useState('en');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!userId) return;

        // Fetch user profile (Language)
        const userRef = doc(db, `users/${userId}`);
        const unsubUser = onSnapshot(userRef, (docSnap) => {
            if (docSnap.exists() && docSnap.data().language) {
                setLanguage(docSnap.data().language.toLowerCase().startsWith('es') ? 'es' : 'en');
            }
        }, (err) => console.error(err));

        // Fetch user settings
        const settingsRef = doc(db, `users/${userId}/settings`, 'preferences');
        const unsubSettings = onSnapshot(settingsRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.monthStartDay) setMonthStartDay(data.monthStartDay);
                if (data.trendPreference) setTrendPreference(data.trendPreference);
            }
            setLoading(false);
        }, (err) => {
            console.error(err);
            setLoading(false);
        });

        return () => {
            unsubUser();
            unsubSettings();
        };
    }, [userId]);



    useEffect(() => {
        localStorage.setItem('finance_trend', trendPreference);
    }, [trendPreference]);

    const updateMonthStartDay = async (day) => {
        if (!userId || day < 1 || day > 28) return;
        try {
            await setDoc(doc(db, `users/${userId}/settings`, 'preferences'), { monthStartDay: day }, { merge: true });
        } catch (err) {
            console.error("Failed to update day:", err);
            setMonthStartDay(day);
        }
    };



    const updateTrendPreference = async (newPref) => {
        if (!userId) return;
        setTrendPreference(newPref); // Optimistic UI update
        try {
            await setDoc(doc(db, `users/${userId}/settings`, 'preferences'), { trendPreference: newPref }, { merge: true });
        } catch (err) {
            console.error("Failed to update trend preference:", err);
        }
    };

    return { monthStartDay, updateMonthStartDay, trendPreference, updateTrendPreference, language, loading };
};
