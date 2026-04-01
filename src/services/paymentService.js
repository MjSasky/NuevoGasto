import { collection, doc, getDocs, setDoc, updateDoc, increment, serverTimestamp, query, where, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

export const DEFAULT_PAYMENT_TYPES = [
    { name: 'Efectivo', usageCount: 0 },
    { name: 'Transferencia', usageCount: 0 },
    { name: 'Crédito', usageCount: 0 },
    { name: 'Débito', usageCount: 0 }
];

let isInitializing = false;

export const initializeDefaultPaymentTypes = async (userId) => {
    if (!userId || isInitializing) return;
    isInitializing = true;
    try {
        // Nested subcollection path: /users/{userId}/paymentTypes
        const paymentsRef = collection(db, 'users', userId, 'paymentTypes');
        const q = query(paymentsRef);
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            // No payment types found for user. Initializing defaults.
            const promises = DEFAULT_PAYMENT_TYPES.map(pt => {
                const docRef = doc(collection(db, 'users', userId, 'paymentTypes'));
                return setDoc(docRef, {
                    name: pt.name,
                    usageCount: pt.usageCount,
                    createdAt: serverTimestamp()
                });
            });
            await Promise.all(promises);
            // Default payment types initialized.
        }
    } catch (error) {
        console.error("Error initializing default payment types:", error);
    } finally {
        isInitializing = false;
    }
};

export const addPaymentType = async (name, userId) => {
    try {
        const docRef = doc(collection(db, 'users', userId, 'paymentTypes'));
        await setDoc(docRef, {
            name,
            usageCount: 0,
            createdAt: serverTimestamp()
        });
        return { id: docRef.id, name, usageCount: 0 };
    } catch (error) {
        console.error("Error adding payment type:", error);
        throw error;
    }
};

export const incrementPaymentTypeUsageByName = async (paymentTypeName, userId) => {
    if (!paymentTypeName || !userId) return;
    try {
        const q = query(collection(db, 'users', userId, 'paymentTypes'),
            where('name', '==', paymentTypeName));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const docRef = snapshot.docs[0];
            await updateDoc(docRef.ref, {
                usageCount: increment(1)
            });
        }
    } catch (error) {
        console.error("Error incrementing payment type usage:", error);
    }
};

export const decrementPaymentTypeUsageByName = async (paymentTypeName, userId) => {
    if (!paymentTypeName || !userId) return;
    try {
        const q = query(collection(db, 'users', userId, 'paymentTypes'),
            where('name', '==', paymentTypeName));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const docRef = snapshot.docs[0];
            if (docRef.data().usageCount <= 0) return; // guard against negative counts
            await updateDoc(docRef.ref, {
                usageCount: increment(-1)
            });
        }
    } catch (error) {
        console.error("Error decrementing payment type usage:", error);
    }
};

export const getPaymentTypesQuery = (userId) => {
    if (!userId) {
        return query(collection(db, 'users', 'INVALID', 'paymentTypes'));
    }
    return query(collection(db, 'users', userId, 'paymentTypes'));
};

export const deletePaymentType = async (paymentTypeId, userId) => {
    try {
        const docRef = doc(db, 'users', userId, 'paymentTypes', paymentTypeId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Error deleting payment type:", error);
        throw error;
    }
};

export const updatePaymentType = async (paymentTypeId, newName, oldName, userId) => {
    try {
        const expensesRef = collection(db, 'users', userId, 'expenses');
        const q = query(expensesRef, where('tipoPago', '==', oldName));
        const snapshot = await getDocs(q);

        const BATCH_LIMIT = 499;
        const batches = [];
        let currentBatch = writeBatch(db);
        let operationCount = 0;

        snapshot.docs.forEach((expenseDoc) => {
            currentBatch.update(expenseDoc.ref, {
                tipoPago: newName
            });
            operationCount++;

            if (operationCount === BATCH_LIMIT) {
                batches.push(currentBatch);
                currentBatch = writeBatch(db);
                operationCount = 0;
            }
        });

        const paymentRef = doc(db, 'users', userId, 'paymentTypes', paymentTypeId);
        currentBatch.update(paymentRef, { name: newName });
        batches.push(currentBatch);

        for (const batch of batches) {
            await batch.commit();
        }

    } catch (error) {
        console.error("Error bulk updating payment type:", error);
        throw error;
    }
};
