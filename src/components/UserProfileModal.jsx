import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase';
import { wipeUserAccountData } from '../services/accountService';
import './UserProfileModal.css';
import { useLanguage } from '../contexts/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';
import packageInfo from '../../package.json';
import { useSettings } from '../hooks/useSettings';
import { useExpenses } from '../hooks/useExpenses';
import { exportData } from '../utils/exportUtils';
import { Download, Tablets, Loader2, ChevronDown } from 'lucide-react';
import { WheelPicker } from './WheelPicker';
import WhatsAppSettings from './WhatsAppSettings';
import { publicRuntime } from '../config/publicRuntime';

export default function UserProfileModal({ userId, onClose }) {
    const { t, language, setLanguage, dateFormat, setDateFormat } = useLanguage();
    const isMobile = useIsMobile();
    const supportEmail = publicRuntime.supportEmail;
    const supportHref = supportEmail ? `mailto:${supportEmail}` : null;
    const [status, setStatus] = useState('idle'); // idle, confirming, wiping, success, error
    const [pendingDateFormat, setPendingDateFormat] = useState(null);
    const [confirmText, setConfirmText] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [locEnabled, setLocEnabled] = useState(() => {
        const stored = localStorage.getItem('finance_loc_enabled');
        return stored === 'true';
    });

    const user = {
        uid: userId,
        email: auth.currentUser?.email,
        displayName: auth.currentUser?.displayName || 'User',
        photoURL: auth.currentUser?.photoURL
    };

    // Advanced Settings State
    const { monthStartDay, updateMonthStartDay, loading: settingsLoading } = useSettings(userId);
    const { expenses, loading: expLoading } = useExpenses(userId);
    const [day, setDay] = useState(1);

    // Export State
    const [exportStart, setExportStart] = useState('');
    const [exportEnd, setExportEnd] = useState('');
    const [minDate, setMinDate] = useState('');
    const [maxDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [isExportingExcel, setIsExportingExcel] = useState(false);
    const [isExportingCSV, setIsExportingCSV] = useState(false);

    // Accordion State
    const [expandedSection, setExpandedSection] = useState(null);
    const [useMoreBtn, setUseMoreBtn] = useState(() => {
        const saved = localStorage.getItem('finance_pref_use_more_btn');
        if (saved !== null) return saved === 'true';
        // Old users keep their preference (implicitly true if they have history)
        return localStorage.getItem('finance_offline_most_used_categoria') !== null;
    });
    const monthStartRef = useRef(null);
    const exportRef = useRef(null);
    const whatsappRef = useRef(null);

    const toggleSection = (section, ref) => {
        if (expandedSection === section) {
            setExpandedSection(null);
        } else {
            setExpandedSection(section);
            // Wait for transition to start before scrolling
            setTimeout(() => {
                ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 100);
        }
    };

    // Initialize Dashboard Settings
    useEffect(() => {
        if (!settingsLoading && !expLoading) {
            setDay(monthStartDay);
            const today = new Date();
            const todayStr = today.toISOString().split('T')[0];
            setExportEnd(todayStr);

            if (expenses.length > 0) {
                const oldestStr = expenses.reduce((min, exp) => exp.date < min ? exp.date : min, expenses[0].date);
                setMinDate(oldestStr);

                let oneMonthAgo = new Date();
                oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
                const oneMonthAgoStr = oneMonthAgo.toISOString().split('T')[0];

                if (oneMonthAgoStr < oldestStr) {
                    setExportStart(oldestStr);
                } else {
                    setExportStart(oneMonthAgoStr);
                }
            } else {
                setExportStart(todayStr);
            }
        }
    }, [settingsLoading, expLoading, monthStartDay, expenses]);

    const handleSaveAdvanced = async () => {
        if (day !== monthStartDay) {
            await updateMonthStartDay(Number(day));
        }
        setExpandedSection(null);
    };

    const handleExport = async (format) => {
        if (!exportStart || !exportEnd) return;
        if (exportStart > exportEnd) {
            alert(t('exportAlertLogic') || 'Invalid dates');
            return;
        }
        if (exportEnd > maxDate) {
            alert(t('exportAlertFuture') || 'End date in future');
            return;
        }
        const filteredExpenses = expenses.filter(e => e.date >= exportStart && e.date <= exportEnd);
        if (filteredExpenses.length === 0) {
            alert(t('exportAlertEmpty') || 'No data');
            return;
        }

        if (format === 'excel') setIsExportingExcel(true);
        if (format === 'csv') setIsExportingCSV(true);

        // Yield to browser event loop to reveal spinner before blocking thread
        setTimeout(async () => {
            try {
                // Fetch categories to inject legacy tags
                const { getDocs, query, collection } = await import('firebase/firestore');
                const catSnapshot = await getDocs(query(collection(db, `users/${user.uid}/categories`)));
                const categoriesList = catSnapshot.docs.map(doc => doc.data());

                await exportData(filteredExpenses, categoriesList, exportStart, exportEnd, format);
            } catch (err) {
                console.error("Export Error:", err);
            } finally {
                setIsExportingExcel(false);
                setIsExportingCSV(false);
            }
        }, 50);
    };

    // Fix 4: Lock body scroll globally when modal is open to prevent underlying canvas drag on iOS
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        document.body.style.position = 'fixed';
        document.body.style.width = '100%';

        return () => {
            document.body.style.overflow = '';
            document.body.style.position = '';
            document.body.style.width = '';
        };
    }, []);

    const handleSignOut = () => {
        signOut(auth).catch(console.error);
        onClose();
    };

    const handleToggleLoc = () => {
        const newVal = !locEnabled;
        setLocEnabled(newVal);
        localStorage.setItem('finance_loc_enabled', newVal.toString());
        window.dispatchEvent(new Event('locationPrefChanged'));
    };

    const handleToggleMoreBtn = (e) => {
        const val = e.target.checked;
        setUseMoreBtn(val);
        localStorage.setItem('finance_pref_use_more_btn', val);
    };

    const handleInitiateWipe = () => {
        setStatus('confirming');
    };

    const handleConfirmWipe = async () => {
        if (confirmText !== 'DELETE') {
            setErrorMsg(t('profile_err_delete'));
            return;
        }

        setStatus('wiping');
        setErrorMsg('');

        try {
            await wipeUserAccountData(user.uid);
            setStatus('success');
            // Give a moment for the user to read the success message before booting them to the login screen
            setTimeout(() => {
                handleSignOut();
            }, 2000);
        } catch (error) {
            console.error("Wipe failed", error);
            setErrorMsg(t('profile_err_wipe'));
            setStatus('confirming');
        }
    };

    const handleCancelWipe = () => {
        setStatus('idle');
        setConfirmText('');
        setErrorMsg('');
    };

    if (!user) return null;

    return createPortal(
        <div className="modal-overlay pop-in" onPointerDown={(e) => { if (e.target === e.currentTarget && status !== 'wiping' && status !== 'success') onClose(); }}>
            <div className="modal-content glass-panel">
                <button className="close-btn" onClick={onClose} disabled={status === 'wiping' || status === 'success'}>✕</button>
                <h2>{t('profile_title')}</h2>

                <div className="modal-body profile-body">
                    {/* Compact Integrated Header */}
                    <div className="profile-header-integrated">
                        {user.photoURL ? (
                            <img src={user.photoURL} alt="Profile" className="profile-small-avatar" referrerPolicy="no-referrer" />
                        ) : (
                            <div className="profile-small-fallback">
                                {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                            </div>
                        )}
                        <div className="profile-info-compact">
                            <h3 className="profile-name-compact">{user.displayName || 'Expenses Tracker User'}</h3>
                            <p className="profile-email-compact">{user.email}</p>
                        </div>
                    </div>

                    <div className="settings-list pop-in">
                        {/* Language Row */}
                        <div className="settings-row">
                            <span className="settings-label">{language === 'es-AR' ? 'Idioma' : 'Language'}</span>
                            <div className="settings-segmented-control">
                                <button
                                    className={`seg-btn ${language === 'en' ? 'active' : ''}`}
                                    onClick={() => setLanguage('en')}
                                >
                                    EN
                                </button>
                                <button
                                    className={`seg-btn ${language === 'es-AR' ? 'active' : ''}`}
                                    onClick={() => setLanguage('es-AR')}
                                >
                                    ES
                                </button>
                            </div>
                        </div>

                        {/* Date Format Row */}
                        <div className="settings-row">
                            <span className="settings-label">
                                {isMobile
                                    ? (language === 'es-AR' ? 'Fecha' : 'Date')
                                    : (language === 'es-AR' ? 'Formato de Fecha' : 'Date Format')}
                            </span>
                            <div className="settings-segmented-control">
                                <button
                                    className={`seg-btn ${dateFormat === 'normal' ? 'active' : ''}`}
                                    onClick={() => {
                                        if (dateFormat === 'normal') return;
                                        setPendingDateFormat('normal');
                                    }}
                                >
                                    DD/MM
                                </button>
                                <button
                                    className={`seg-btn ${dateFormat === 'american' ? 'active' : ''}`}
                                    onClick={() => {
                                        if (dateFormat === 'american') return;
                                        setPendingDateFormat('american');
                                    }}
                                >
                                    MM/DD
                                </button>
                            </div>
                        </div>

                        {/* Location Row */}
                        <div className="settings-row">
                            <div className="settings-label-group">
                                <span className="settings-label">{t('profile_loc_services')}</span>
                                <div className="info-tooltip-container">
                                    <div className="info-text-btn custom-i-btn">ⓘ</div>
                                    <div className="info-tooltip-text">{t('profile_loc_info')}</div>
                                </div>
                            </div>
                            <label className="switch compact-switch">
                                <input type="checkbox" checked={locEnabled} onChange={handleToggleLoc} />
                                <span className="slider round"></span>
                            </label>
                        </div>

                        {/* Mobile "More" Button Toggle */}
                        {isMobile && (
                            <div className="settings-row">
                                <div className="settings-label-group">
                                    <span className="settings-label">{t('profile_more_btn')}</span>
                                    <div className="info-tooltip-container">
                                        <div className="info-text-btn custom-i-btn">ⓘ</div>
                                        <div className="info-tooltip-text" style={{ whiteSpace: 'normal', transform: 'translateX(-50%)', bottom: '150%', left: '50%', textAlign: 'center', width: '250px' }}>
                                            {t('profile_more_btn_info')}
                                        </div>
                                    </div>
                                </div>
                                <label className="switch compact-switch">
                                    <input type="checkbox" checked={useMoreBtn} onChange={handleToggleMoreBtn} />
                                    <span className="slider round"></span>
                                </label>
                            </div>
                        )}

                        {/* Accordion 1: Month Start Day */}
                        <div className={`settings-row action-row accordion-toggle ${expandedSection === 'monthStart' ? 'expanded' : ''}`} onClick={() => toggleSection('monthStart', monthStartRef)} ref={monthStartRef}>
                            <div className="accordion-label">
                                <span className="settings-label">{t('monthStartDay')}</span>
                            </div>
                            <ChevronDown className="accordion-icon" size={20} />
                        </div>
                        <div className={`accordion-content ${expandedSection === 'monthStart' ? 'expanded' : ''}`}>
                            <p className="accordion-subtext" style={{ marginBottom: '12px', marginTop: 0 }}>{t('monthStartHelp')}</p>
                            <div className="wheel-picker-wrapper">
                                <WheelPicker value={Number(day)} onChange={setDay} />
                            </div>
                            <button onClick={handleSaveAdvanced} className="btn-primary-compact">{language === 'es-AR' ? 'Guardar' : 'Save'}</button>
                        </div>

                        {/* Accordion 2: Export Data */}
                        <div className={`settings-row action-row accordion-toggle ${expandedSection === 'exportData' ? 'expanded' : ''}`} onClick={() => toggleSection('exportData', exportRef)} ref={exportRef}>
                            <div className="accordion-label">
                                <span className="settings-label">{t('exportData')}</span>
                            </div>
                            <ChevronDown className="accordion-icon" size={20} />
                        </div>
                        <div className={`accordion-content ${expandedSection === 'exportData' ? 'expanded' : ''}`}>
                            <p className="accordion-subtext" style={{ marginBottom: '16px', marginTop: 0 }}>{t('exportFormatInfo')}</p>

                            <div className="export-date-group">
                                <div className="export-date-field">
                                    <label>{t('exportFrom')}</label>
                                    <input
                                        type="date"
                                        value={exportStart}
                                        onChange={(e) => setExportStart(e.target.value)}
                                        min={minDate}
                                        max={exportEnd}
                                    />
                                </div>
                                <div className="export-date-field">
                                    <label>{t('exportTo')}</label>
                                    <input
                                        type="date"
                                        value={exportEnd}
                                        onChange={(e) => setExportEnd(e.target.value)}
                                        min={exportStart}
                                        max={maxDate}
                                    />
                                </div>
                            </div>

                            <div className="export-btn-group">
                                <button
                                    className="export-btn export-btn-csv"
                                    onClick={() => handleExport('csv')}
                                    disabled={expLoading || settingsLoading || isExportingCSV || isExportingExcel}
                                >
                                    {isExportingCSV ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                                    {t('exportBtnC')}
                                </button>
                                <button
                                    className="export-btn export-btn-excel"
                                    onClick={() => handleExport('excel')}
                                    disabled={expLoading || settingsLoading || isExportingExcel || isExportingCSV}
                                >
                                    {isExportingExcel ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                                    {t('exportBtnE')}
                                </button>
                            </div>
                        </div>

                        {publicRuntime.enableWhatsAppLinking && (
                            <>
                                {/* Accordion 3: WhatsApp Bot */}
                                <div className={`settings-row action-row accordion-toggle ${expandedSection === 'whatsapp' ? 'expanded' : ''}`} onClick={() => toggleSection('whatsapp', whatsappRef)} ref={whatsappRef}>
                                    <div className="accordion-label">
                                        <span className="settings-label">WhatsApp Bot (IA)</span>
                                    </div>
                                    <ChevronDown className="accordion-icon" size={20} />
                                </div>
                                <div className={`accordion-content ${expandedSection === 'whatsapp' ? 'expanded' : ''}`}>
                                    <WhatsAppSettings userId={user.uid} />
                                </div>
                            </>
                        )}

                        {/* Support Row */}
                        {supportHref && (
                            <a href={supportHref} target="_blank" rel="noopener noreferrer" className="settings-row action-row">
                            <span className="settings-label">{language === 'es-AR' ? 'Contacto / Soporte' : 'Support / Feedback'}</span>
                            <span className="action-icon">↗</span>
                            </a>
                        )}

                        {/* Sign Out Row */}
                        <div className="settings-row action-row text-center danger-text-row" onPointerDown={status === 'idle' ? handleSignOut : undefined} style={{ opacity: status !== 'idle' ? 0.5 : 1, touchAction: 'manipulation' }}>
                            <span className="settings-label text-center-full">{t('profile_signout')}</span>
                        </div>
                    </div>

                    {/* Danger Zone Accordion / Expander */}
                    <div className="danger-zone-compact">
                        {status === 'idle' && (
                            <button className="danger-text-btn" onClick={handleInitiateWipe}>
                                {t('profile_delete_btn')}
                            </button>
                        )}

                        {status === 'confirming' && (
                            <div className="wipe-confirmation-compact pop-in">
                                <p className="warning-text-compact">
                                    <strong>{t('profile_warning_strong')}</strong> {t('profile_warning_text')}
                                </p>
                                <div className="confirm-input-group">
                                    <input
                                        type="text"
                                        value={confirmText}
                                        onChange={(e) => setConfirmText(e.target.value)}
                                        placeholder="DELETE"
                                        className="confirm-input-compact"
                                        autoComplete="off"
                                    />
                                    <button className="danger-btn-compact" onClick={handleConfirmWipe}>{t('profile_wipe_btn')}</button>
                                </div>
                                {errorMsg && <p className="error-text-small">{errorMsg}</p>}
                                <button className="cancel-text-btn" onClick={handleCancelWipe}>{t('cancel')}</button>
                            </div>
                        )}

                        {status === 'wiping' && (
                            <div className="wipe-loading-compact">
                                <p>{t('profile_wiping')}</p>
                            </div>
                        )}

                        {status === 'success' && (
                            <div className="wipe-success-compact pop-in">
                                <p>{t('profile_wipe_success')}</p>
                            </div>
                        )}
                    </div>
                </div>
                <div className="app-version">v{packageInfo.version}</div>
                {/* Format Confirmation Modal */}
                {pendingDateFormat && (
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, borderRadius: '24px', padding: '24px' }}>
                        <div className="glass-panel" style={{ padding: '24px', background: 'var(--bg-card)', border: '1px solid rgba(255,255,255,0.1)', textAlign: 'center', width: '100%' }}>
                            <h3 style={{ marginTop: 0, marginBottom: '16px', color: 'var(--text-primary)' }}>
                                {language === 'es-AR' ? 'Formato de Fecha' : 'Date Format'}
                            </h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px', lineHeight: 1.5 }}>
                                {language === 'es-AR'
                                    ? (pendingDateFormat === 'american'
                                        ? '¿Cambiar al formato Americano (MM/DD)? Este cambio es solo visual y listará los días como Mes/Día en tu interfaz.'
                                        : '¿Cambiar al formato Normal (DD/MM)? Este cambio revertirá las fechas a Día/Mes.')
                                    : (pendingDateFormat === 'american'
                                        ? 'Switch to American format (MM/DD)? This visual change applies everywhere.'
                                        : 'Switch back to Normal format (DD/MM)? Dates will be displayed as Day/Month.')}
                            </p>
                            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                                <button className="btn-secondary" onClick={() => setPendingDateFormat(null)} style={{ flex: 1, padding: '10px' }}>
                                    {language === 'es-AR' ? 'Cancelar' : 'Cancel'}
                                </button>
                                <button className="btn-primary" onClick={() => {
                                    setDateFormat(pendingDateFormat);
                                    setPendingDateFormat(null);
                                }} style={{ flex: 1, padding: '10px' }}>
                                    {language === 'es-AR' ? 'Confirmar' : 'Confirm'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
