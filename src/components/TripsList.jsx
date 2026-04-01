import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { Plane, Plus, Trash2, AlertTriangle } from 'lucide-react';

const TripsList = ({ trips, onSelectTrip, onNewTrip, onDeleteTrip }) => {
    const { t } = useLanguage();
    const [tripToDelete, setTripToDelete] = useState(null);

    const calcDays = (start, end) => {
        const diff = new Date(end).getTime() - new Date(start).getTime();
        return Math.max(1, Math.ceil(diff / (1000 * 3600 * 24)) + 1);
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y.substring(2)}`;
    };

    const getTwemojiUrl = (emoji) => {
        if (!emoji) emoji = '✈️';
        // Convert emoji to hex unicode points for Twemoji CDN
        const code = Array.from(emoji)
            .map(char => char.codePointAt(0).toString(16))
            .join('-');

        // Handle common emoji variations (like stripping fe0f)
        let cleanCode = code;
        if (code.includes('200d')) {
            // keep complex emojis
        } else {
            cleanCode = code.replace(/-fe0f/g, '');
        }

        return `https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/${cleanCode}.svg`;
    };

    const getStatus = (startStr, endStr) => {
        const [sY, sM, sD] = startStr.split('-');
        const [eY, eM, eD] = endStr.split('-');
        const start = new Date(sY, sM - 1, sD);
        const end = new Date(eY, eM - 1, eD);
        end.setHours(23, 59, 59, 999);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (today > end) return 'past';
        if (today < start) return 'future';
        return 'ongoing';
    };

    const categorizedTrips = { ongoing: [], future: [], past: [] };

    trips.forEach(trip => {
        categorizedTrips[getStatus(trip.desde, trip.hasta)].push(trip);
    });

    categorizedTrips.ongoing.sort((a, b) => new Date(a.hasta) - new Date(b.hasta));
    categorizedTrips.future.sort((a, b) => new Date(a.desde) - new Date(b.desde));
    categorizedTrips.past.sort((a, b) => new Date(b.hasta) - new Date(a.hasta));

    const sortedTrips = [
        ...categorizedTrips.ongoing.map(t => ({ ...t, status: 'ongoing' })),
        ...categorizedTrips.future.map(t => ({ ...t, status: 'future' })),
        ...categorizedTrips.past.map(t => ({ ...t, status: 'past' }))
    ];

    return (
        <div className="trips-container">
            <div className="trips-header">
                <h2 className="panel-title" style={{ marginBottom: 0, borderBottom: 'none', fontSize: '24px', textTransform: 'capitalize', fontWeight: 600, letterSpacing: '-0.02em', margin: 0 }}>
                    {t('trips')}
                </h2>
                <button className="new-trip-btn pop-in" onPointerDown={onNewTrip}>
                    <Plus size={18} />
                    {t('trips_new')}
                </button>
            </div>
            {trips.length === 0 ? (
                <div className="trips-empty glass-panel pop-in" style={{ padding: '40px 24px' }}>
                    <div className="trips-empty-icon" style={{ fontSize: '3.5rem', marginBottom: '16px' }}>🗺️</div>
                    <h3 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '12px' }}>{t('trips_empty_title')}</h3>
                    <p style={{ fontSize: '1rem', color: 'var(--text-secondary)', lineHeight: '1.6', margin: '0 auto', maxWidth: '320px' }}>
                        {t('trips_empty_desc')}
                    </p>
                </div>
            ) : (
                <div className="trips-list">
                    {sortedTrips.map(trip => (
                        <div
                            key={trip.id}
                            className={`trip-card glass-panel pop-in modern-trip-card ${trip.status === 'past' ? 'trip-status-past' : ''}`}
                            onPointerDown={() => onSelectTrip(trip)}
                        >
                            <div className="trip-card-emoji-wrapper">
                                <img
                                    src={getTwemojiUrl(trip.emoji)}
                                    className="trip-emoji"
                                    style={{ width: '32px', height: '32px', objectFit: 'contain' }}
                                    alt={trip.emoji || 'trip icon'}
                                    draggable="false"
                                />
                            </div>

                            <div className="trip-card-content">
                                <div className="trip-card-header">
                                    <h3 className="trip-card-title">{trip.nombre}</h3>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                        <span className={`trip-status-badge status-${trip.status}`}>
                                            {t(`trips_status_${trip.status}`)}
                                        </span>
                                        <span className="trip-card-duration-badge">
                                            {calcDays(trip.desde, trip.hasta)} {t('trips_days')}
                                        </span>
                                    </div>
                                </div>

                                <div className="trip-card-footer">
                                    <span className="trip-card-dates-modern">
                                        {formatDate(trip.desde)} <span className="date-arrow">→</span> {formatDate(trip.hasta)}
                                    </span>
                                    <button
                                        className="trip-card-delete-modern"
                                        onPointerDown={(e) => {
                                            e.stopPropagation();
                                            setTripToDelete(trip.id);
                                        }}
                                        aria-label="Delete Trip"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {tripToDelete && (
                <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onPointerDown={() => setTripToDelete(null)}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }} onPointerDown={(e) => e.stopPropagation()}>
                        <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                            <Trash2 size={42} />
                        </div>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem' }}>{t('delete_trip_title') || '¿Eliminar viaje?'}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
                            <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
                            <span>{t('trips_delete_confirm') || '¿Estás seguro de que querés eliminar este viaje y sus estadísticas?'}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                className="btn-secondary"
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600 }}
                                onClick={() => setTripToDelete(null)}
                            >
                                {t('cancel') || 'Cancelar'}
                            </button>
                            <button
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: '#ef4444', color: 'white', border: 'none', cursor: 'pointer' }}
                                onClick={() => {
                                    onDeleteTrip(tripToDelete);
                                    setTripToDelete(null);
                                }}
                            >
                                {t('delete') || 'Eliminar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TripsList;
