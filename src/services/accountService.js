import { collection, query, getDocs, deleteDoc, doc, where } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Erases all isolated documents belonging to a single user.
 * Assumes Firestore Security rules are enforcing `userId` matches.
 * @param {string} userId - The Google Auth UID of the current user.
 */
export const wipeUserAccountData = async (userId) => {
    if (!userId) throw new Error("A valid userId is required to wipe data.");

    const collectionsToClear = [
        'expenses',
        'walletExpenses',
        'wallets',
        'loans',
        'trips',
        'categories',
        'currencies',
        'paymentTypes'
    ];

    try {
        // We run these operations sequentially to avoid overwhelming the client or hitting immediate rate limits 
        // for standard sized accounts. For massive accounts, a Cloud Function is better, but this handles 99% of cases securely.
        for (const colName of collectionsToClear) {
            // Target the nested subcollection directly
            const q = query(collection(db, 'users', userId, colName));
            const querySnapshot = await getDocs(q);

            // Delete all documents found in this scoped query
            const deletePromises = querySnapshot.docs.map(document =>
                deleteDoc(doc(db, 'users', userId, colName, document.id))
            );

            await Promise.all(deletePromises);
        }

        // Delete settings subcollection items explicitly
        await deleteDoc(doc(db, 'users', userId, 'settings', 'preferences'));
        await deleteDoc(doc(db, 'users', userId, 'settings', 'categoryDictionary'));
        await deleteDoc(doc(db, 'users', userId, 'settings', 'metrics'));

        // Remove WhatsApp links owned by the current user
        const whatsappLinksQuery = query(collection(db, 'whatsapp_links'), where('uid', '==', userId));
        const whatsappLinksSnapshot = await getDocs(whatsappLinksQuery);
        const whatsappDeletePromises = whatsappLinksSnapshot.docs.map((document) =>
            deleteDoc(doc(db, 'whatsapp_links', document.id))
        );
        await Promise.all(whatsappDeletePromises);

        // Finally, delete the root user document itself (where settings like language are stored)
        await deleteDoc(doc(db, 'users', userId));

        return true;
    } catch (error) {
        console.error("Error wiping account data:", error);
        throw error;
    }
};
