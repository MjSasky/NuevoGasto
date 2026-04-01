import { collection, doc, getDocs, setDoc, updateDoc, increment, serverTimestamp, query, where, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

export const DEFAULT_CATEGORIES = [
    { name: 'Supermercado / Kiosko', icon: '🛒', usageCount: 0 },
    { name: 'Almuerzo / Cena', icon: '🍽️', usageCount: 0 },
    { name: 'Transporte', icon: '🚌', usageCount: 0 },
    { name: 'Café / Merienda', icon: '☕', usageCount: 0 },
    { name: 'Software', icon: '💻', usageCount: 0 },
    { name: 'Entretenimiento', icon: '🍿', usageCount: 0 },
    { name: 'Helado', icon: '🍦', usageCount: 0 },
    { name: 'Regalos', icon: '🎁', usageCount: 0 }
];

let isInitializing = false;

export const initializeDefaultCategories = async (userId) => {
    if (!userId || isInitializing) return;
    isInitializing = true;
    try {
        // Nested subcollection path: /users/{userId}/categories
        const categoriesRef = collection(db, 'users', userId, 'categories');
        const q = query(categoriesRef);
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            // No categories found for user. Initializing defaults.
            const promises = DEFAULT_CATEGORIES.map(cat => {
                const docRef = doc(collection(db, 'users', userId, 'categories'));
                return setDoc(docRef, {
                    name: cat.name,
                    icon: cat.icon,
                    usageCount: cat.usageCount,
                    createdAt: serverTimestamp()
                });
            });
            await Promise.all(promises);
            // Default categories initialized.
        }
    } catch (error) {
        console.error("Error initializing default categories:", error);
    } finally {
        isInitializing = false;
    }
};

export const addCategory = async (name, icon, userId) => {
    try {
        const docRef = doc(collection(db, 'users', userId, 'categories'));
        await setDoc(docRef, {
            name,
            icon,
            usageCount: 0,
            createdAt: serverTimestamp()
        });

        // Append to historical dictionary
        const dictRef = doc(db, 'users', userId, 'settings', 'categoryDictionary');
        await setDoc(dictRef, { [name]: icon }, { merge: true });

        return { id: docRef.id, name, icon, usageCount: 0 };
    } catch (error) {
        console.error("Error adding category:", error);
        throw error;
    }
};

export const incrementCategoryUsageByName = async (categoryName, userId) => {
    if (!categoryName || !userId) return;
    try {
        // Query Category subcollection by name
        const q = query(collection(db, 'users', userId, 'categories'),
            where('name', '==', categoryName));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const categoryDoc = snapshot.docs[0];
            await updateDoc(categoryDoc.ref, {
                usageCount: increment(1)
            });
        }
    } catch (error) {
        console.error("Error incrementing category usage:", error);
    }
};

export const decrementCategoryUsageByName = async (categoryName, userId) => {
    if (!categoryName || !userId) return;
    try {
        const q = query(collection(db, 'users', userId, 'categories'),
            where('name', '==', categoryName));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const categoryDoc = snapshot.docs[0];
            if (categoryDoc.data().usageCount <= 0) return; // guard against negative counts
            await updateDoc(categoryDoc.ref, {
                usageCount: increment(-1)
            });
        }
    } catch (error) {
        console.error("Error decrementing category usage:", error);
    }
};

export const getCategoriesQuery = (userId) => {
    if (!userId) {
        // Return dummy path so it fails gracefully/empty if logged out
        return query(collection(db, 'users', 'INVALID', 'categories'));
    }
    // Path-based ownership eliminates the need for where('userId')
    return query(collection(db, 'users', userId, 'categories'));
};

export const deleteCategory = async (categoryId, userId) => {
    try {
        const docRef = doc(db, 'users', userId, 'categories', categoryId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Error deleting category:", error);
        throw error;
    }
};

export const updateCategory = async (categoryId, newName, newIcon, oldName, userId) => {
    try {
        const expensesRef = collection(db, 'users', userId, 'expenses');
        const q = query(expensesRef, where('categoria', '==', oldName));
        const snapshot = await getDocs(q);

        const BATCH_LIMIT = 499;
        const batches = [];
        let currentBatch = writeBatch(db);
        let operationCount = 0;

        snapshot.docs.forEach((expenseDoc) => {
            currentBatch.update(expenseDoc.ref, {
                categoria: newName,
            });
            operationCount++;

            if (operationCount === BATCH_LIMIT) {
                batches.push(currentBatch);
                currentBatch = writeBatch(db);
                operationCount = 0;
            }
        });

        // Insert Category update and Dictionary merge inside the last pending batch block
        const categoryRef = doc(db, 'users', userId, 'categories', categoryId);
        currentBatch.update(categoryRef, { name: newName, icon: newIcon });

        const dictRef = doc(db, 'users', userId, 'settings', 'categoryDictionary');
        currentBatch.set(dictRef, { [newName]: newIcon }, { merge: true });
        currentBatch.set(dictRef, { [oldName]: newIcon }, { merge: true });

        batches.push(currentBatch);

        // Commit all bulk arrays sequentially
        for (const batch of batches) {
            await batch.commit();
        }

    } catch (error) {
        console.error("Error bulk updating category:", error);
        throw error;
    }
};
