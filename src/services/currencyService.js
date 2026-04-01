import { collection, doc, getDocs, setDoc, updateDoc, increment, serverTimestamp, query, where, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const DEFAULT_CURRENCIES = [
    { code: 'ARS', name: 'Argentine Peso', country: 'Argentina', flag: '🇦🇷', usageCount: 0 },
    { code: 'USD', name: 'US Dollar', country: 'United States', flag: '🇺🇸', usageCount: 0 }
];

let isInitializing = false;

export const initializeDefaultCurrencies = async (userId) => {
    if (!userId || isInitializing) return;
    isInitializing = true;
    try {
        // Nested subcollection path: /users/{userId}/currencies
        const currenciesRef = collection(db, 'users', userId, 'currencies');
        const q = query(currenciesRef);
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            // No currencies found for user. Initializing defaults.
            const promises = DEFAULT_CURRENCIES.map(curr => {
                const docRef = doc(collection(db, 'users', userId, 'currencies'));
                return setDoc(docRef, {
                    code: curr.code,
                    name: curr.name,
                    country: curr.country,
                    flag: curr.flag,
                    usageCount: curr.usageCount,
                    createdAt: serverTimestamp()
                });
            });
            await Promise.all(promises);
            // Default currencies initialized.
        }
    } catch (error) {
        console.error("Error initializing default currencies:", error);
    } finally {
        isInitializing = false;
    }
};

export const addCurrency = async (currencyData, userId) => {
    try {
        const docRef = doc(collection(db, 'users', userId, 'currencies'));
        await setDoc(docRef, {
            ...currencyData,
            usageCount: 0,
            createdAt: serverTimestamp()
        });
        return { id: docRef.id, ...currencyData, usageCount: 0 };
    } catch (error) {
        console.error("Error adding currency:", error);
        throw error;
    }
};

export const incrementCurrencyUsageByCode = async (currencyCode, userId) => {
    if (!currencyCode || !userId) return;
    try {
        const q = query(collection(db, 'users', userId, 'currencies'),
            where('code', '==', currencyCode));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const currencyDoc = snapshot.docs[0];
            await updateDoc(currencyDoc.ref, {
                usageCount: increment(1)
            });
        }
    } catch (error) {
        console.error("Error incrementing currency usage:", error);
    }
};

export const decrementCurrencyUsageByCode = async (currencyCode, userId) => {
    if (!currencyCode || !userId) return;
    try {
        const q = query(collection(db, 'users', userId, 'currencies'),
            where('code', '==', currencyCode));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const docRef = snapshot.docs[0];
            if (docRef.data().usageCount <= 0) return; // guard against negative counts
            await updateDoc(docRef.ref, {
                usageCount: increment(-1)
            });
        }
    } catch (error) {
        console.error("Error decrementing currency usage:", error);
    }
};

export const getCurrenciesQuery = (userId) => {
    if (!userId) {
        return query(collection(db, 'users', 'INVALID', 'currencies'));
    }
    return query(collection(db, 'users', userId, 'currencies'));
};

export const deleteCurrency = async (currencyId, userId) => {
    try {
        const docRef = doc(db, 'users', userId, 'currencies', currencyId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Error deleting currency:", error);
        throw error;
    }
};
