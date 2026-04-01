import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../contexts/LanguageContext';
import DateRangePicker from './DateRangePicker';
import EmojiPicker from 'emoji-picker-react';

const NewTripModal = ({ onClose, onSave }) => {
    const { t } = useLanguage();
    const [nombre, setNombre] = useState('');
    const [emoji, setEmoji] = useState('✈️');
    const [desde, setDesde] = useState('');
    const [hasta, setHasta] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPicker, setShowPicker] = useState(false);
    const [showCloseBtn, setShowCloseBtn] = useState(false);
    const pickerRef = useRef(null);

    const getTwemojiUrl = (emj) => {
        if (!emj) emj = '✈️';
        const code = Array.from(emj).map(char => char.codePointAt(0).toString(16)).join('-');
        const cleanCode = code.includes('200d') ? code : code.replace(/-fe0f/g, '');
        return `https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/${cleanCode}.svg`;
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowCloseBtn(true);
        }, 200);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) {
                setShowPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSave = async () => {
        if (!nombre.trim()) {
            setError(t('trips_error_no_name'));
            return;
        }
        if (!desde || !hasta || hasta < desde) {
            setError(t('trips_error_dates'));
            return;
        }
        setIsSubmitting(true);
        setError('');
        try {
            await onSave({ nombre: nombre.trim(), emoji, desde, hasta });
            onClose();
        } catch (err) {
            console.error(err);
            setError(t('status_error'));
            setIsSubmitting(false);
        }
    };

    return createPortal(
        <div className="modal-overlay slide-up trip-overlay-mobile" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-container glass-panel trip-modal-ext" style={{ height: 'auto', minHeight: 'fit-content' }}>
                <div className="modal-header" style={{ position: 'relative' }}>
                    <h2>{t('trips_new')}</h2>
                    {showCloseBtn && (
                        <button className="close-btn" onClick={onClose} style={{ position: 'absolute', top: '-8px', right: '-8px' }}>✕</button>
                    )}
                </div>
                <div className="form-section trip-form-desktop-grid">
                    {error && <div className="error-message trip-error-full" style={{ marginBottom: '16px' }}>{error}</div>}

                    <div className="trip-top-row">
                        <div className="input-group trip-icon-wrapper">
                            <label className="mobile-hide-label" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>{t('trips_icon_label') || 'Icono'}</label>
                            <div className="custom-select-container icon-picker-container" style={{ position: 'relative' }} ref={pickerRef}>
                                <div
                                    className="custom-select-trigger icon-input-btn"
                                    onPointerDown={(e) => {
                                        e.preventDefault();
                                        setShowPicker(!showPicker);
                                    }}
                                    style={{ justifyContent: 'center', padding: '0', borderRadius: '16px', background: 'var(--input-bg)', border: '1px solid var(--border-light)', width: '100%' }}
                                >
                                    <img
                                        src={getTwemojiUrl(emoji)}
                                        className="trip-icon-span"
                                        style={{ width: '40px', height: '40px', objectFit: 'contain' }}
                                        alt={emoji}
                                        draggable="false"
                                    />
                                </div>
                                {showPicker && (
                                    <div className="picker-flyout slide-up" style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, zIndex: 1000, borderRadius: '16px', border: '1px solid rgba(255,255,255,0.1)' }}>
                                        <EmojiPicker onEmojiClick={(ed) => { setEmoji(ed.emoji); setShowPicker(false); }} theme="dark" />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="input-group trip-name-wrapper">
                            <label className="mobile-hide-label" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>{t('trips_name_label')}</label>
                            <input
                                type="text"
                                className="trip-name-input"
                                value={nombre}
                                onChange={(e) => setNombre(e.target.value)}
                                placeholder={t('trips_name_placeholder')}
                                autoComplete="off"
                                style={{ borderRadius: '16px', padding: '0 20px', width: '100%', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <div className="input-group trip-date-col" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <label className="mobile-hide-label" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>{t('trips_fechas_label') || 'Fechas del viaje'}</label>
                        <DateRangePicker
                            startDate={desde}
                            endDate={hasta}
                            onDateChange={(start, end) => {
                                setDesde(start);
                                setHasta(end);
                            }}
                        />
                    </div>

                    <div className="trip-submit-wrapper">
                        <button
                            className={`submit-btn ${isSubmitting ? 'loading' : ''}`}
                            onPointerDown={handleSave}
                            disabled={isSubmitting}
                            style={{ width: '100%', height: '56px', fontSize: '1.1rem', borderRadius: '16px', background: 'var(--primary-violet)' }}
                        >
                            {isSubmitting ? t('loading') : t('trips_create')}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default NewTripModal;
