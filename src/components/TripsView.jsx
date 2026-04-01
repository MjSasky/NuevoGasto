import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { saveTrip, deleteTrip } from '../services/tripsService';
import TripsList from './TripsList';
import TripDashboard from './TripDashboard';
import NewTripModal from './NewTripModal';
import './TripsView.css';

const TripsView = ({ userId }) => {
    const [trips, setTrips] = useState([]);
    const [selectedTrip, setSelectedTrip] = useState(null);
    const [showNewModal, setShowNewModal] = useState(false);

    useEffect(() => {
        if (!userId) {
            setTrips([]);
            return;
        }

        const q = query(
            collection(db, 'users', userId, 'trips'),
            orderBy('createdAt', 'desc')
        );

        const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
            const tripsData = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setTrips(tripsData);
        });

        return () => unsubscribeSnapshot();
    }, [userId]);

    const handleSaveTrip = async (tripData) => {
        if (!userId) return;
        await saveTrip(userId, tripData);
    };

    const handleDeleteTrip = async (tripId) => {
        if (!userId) return;
        await deleteTrip(userId, tripId);
        if (selectedTrip?.id === tripId) {
            setSelectedTrip(null);
        }
    };

    return (
        <div className="page--scrollable" style={{ background: 'var(--bg-card)' }}>
            {selectedTrip ? (
                <TripDashboard
                    userId={userId}
                    trip={selectedTrip}
                    onBack={() => setSelectedTrip(null)}
                />
            ) : (
                <TripsList
                    trips={trips}
                    onSelectTrip={setSelectedTrip}
                    onNewTrip={() => setShowNewModal(true)}
                    onDeleteTrip={handleDeleteTrip}
                />
            )}

            {showNewModal && (
                <NewTripModal
                    onClose={() => setShowNewModal(false)}
                    onSave={handleSaveTrip}
                />
            )}
        </div>
    );
};

export default TripsView;
