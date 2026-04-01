import React, { useState, useEffect, useRef } from 'react';
import MonthlyView from './MonthlyView';
import AnnualView from './AnnualView';
import AllTimeDashboardView from './AllTimeDashboardView';
import { useLanguage } from '../contexts/LanguageContext';
import { useSettings } from '../hooks/useSettings';
import { X, Plane } from 'lucide-react';

const DashboardContainer = ({ userId, onClose, onNavigateTrips, onInlineVisibilityChange, userProfile, selectedWallet }) => {
    const { t } = useLanguage();
    const [view, setView] = useState('monthly');
    const bottomRef = useRef(null);

    useEffect(() => {
        if (!onInlineVisibilityChange) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                onInlineVisibilityChange(entry.isIntersecting);
            },
            { threshold: 0.1 }
        );
        if (bottomRef.current) {
            observer.observe(bottomRef.current);
        }
        return () => observer.disconnect();
    }, [onInlineVisibilityChange, view]);

    return (
        <div className={`page--scrollable dashboard-wrapper`} style={{ background: 'var(--bg-card)' }}>

            {/* Premium Segmented Controls (Now acts as the local header) */}
            <div style={{ position: 'sticky', top: 0, zIndex: 10, padding: '8px 16px', background: 'var(--bg-dark)', borderBottom: '1px solid var(--border-light)' }}>
                <div className="segmented-control" style={{ display: 'flex', background: 'rgba(0,0,0,0.2)', borderRadius: '12px', padding: '4px', position: 'relative', marginBottom: 0 }}>
                    <button
                        className={`segment-btn ${view === 'monthly' ? 'active' : ''}`}
                        onPointerDown={() => setView('monthly')}
                        style={{ flex: 1, padding: '8px', border: 'none', background: 'transparent', color: view === 'monthly' ? '#fff' : 'rgba(255,255,255,0.6)', fontWeight: 'bold', zIndex: 2, transition: 'all 0.3s', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                    >{t('monthly')}</button>
                    <button
                        className={`segment-btn ${view === 'annual' ? 'active' : ''}`}
                        onPointerDown={() => setView('annual')}
                        style={{ flex: 1, padding: '8px', border: 'none', background: 'transparent', color: view === 'annual' ? '#fff' : 'rgba(255,255,255,0.6)', fontWeight: 'bold', zIndex: 2, transition: 'all 0.3s', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                    >{t('annual')}</button>
                    <button
                        className={`segment-btn ${view === 'all-time' ? 'active' : ''}`}
                        onPointerDown={() => setView('all-time')}
                        style={{ flex: 1, padding: '8px', border: 'none', background: 'transparent', color: view === 'all-time' ? '#fff' : 'rgba(255,255,255,0.6)', fontWeight: 'bold', zIndex: 2, transition: 'all 0.3s', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                    >{t('allTime')}</button>

                    <div className="segment-indicator" style={{
                        position: 'absolute', top: '4px', bottom: '4px', left: '4px', width: 'calc(33.333% - 2.66px)',
                        background: 'var(--primary-violet)', borderRadius: '8px', zIndex: 1, transition: 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                        transform: `translateX(${view === 'monthly' ? '0' : view === 'annual' ? '100%' : '200%'})`
                    }}></div>
                </div>
            </div>

            <div className="page-inner dashboard-content-area" style={{ maxWidth: '1200px', margin: '0 auto' }}>
                {view === 'monthly' && <MonthlyView userId={userId} userProfile={userProfile} selectedWallet={selectedWallet} />}
                {view === 'annual' && <AnnualView userId={userId} userProfile={userProfile} selectedWallet={selectedWallet} />}
                {view === 'all-time' && <AllTimeDashboardView userId={userId} userProfile={userProfile} selectedWallet={selectedWallet} />}
            </div>

            {/* Inline Mobile Trips Button (Triggers floating pill hide/show) */}
            <div ref={bottomRef} style={{ padding: '0 16px 24px 16px', display: 'flex', justifyContent: 'center' }} className="trips-only-mobile">
                <button
                    onPointerDown={onNavigateTrips}
                    className="pop-in"
                    style={{
                        background: 'var(--primary-violet)',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '12px',
                        padding: '16px 32px',
                        borderRadius: '100px',
                        border: 'none',
                        width: '100%',
                        maxWidth: '300px',
                        fontSize: '1.1rem',
                        fontWeight: 600,
                        boxShadow: '0 4px 15px rgba(0, 0, 0, 0.4)',
                        transition: 'transform 0.2s',
                        touchAction: 'manipulation',
                        cursor: 'pointer'
                    }}
                >
                    <Plane size={24} />
                    <span>{t('trips') || 'Viajes'}</span>
                </button>
            </div>
        </div>
    );
};

export default DashboardContainer;
