import { db } from '../firebase';
import { collection, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

export const saveTrip = async (userId, tripData, tripId = null) => {
    if (!userId) throw new Error('User ID is required');

    const tripRef = tripId
        ? doc(db, 'users', userId, 'trips', tripId)
        : doc(collection(db, 'users', userId, 'trips'));

    const payload = {
        ...tripData,
        createdAt: tripData.createdAt || serverTimestamp(),
    };

    await setDoc(tripRef, payload);
    return tripRef.id;
};

export const deleteTrip = async (userId, tripId) => {
    if (!userId || !tripId) throw new Error('User ID and Trip ID are required');
    await deleteDoc(doc(db, 'users', userId, 'trips', tripId));
};
