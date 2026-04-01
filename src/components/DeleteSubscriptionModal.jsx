import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { X, CalendarX, Trash2, Scissors } from 'lucide-react';

export default function DeleteSubscriptionModal({ expense, onClose, onCancelFuture, onDeleteEntirely, onDeleteSingle }) {
    const { t } = useLanguage();
    const [confirmAction, setConfirmAction] = useState(null); // 'cancel' | 'entire' | 'single'
    const [isDeleting, setIsDeleting] = useState(false);

    if (!expense) return null;

    const handleProceed = async () => {
        setIsDeleting(true);
        try {
            if (confirmAction === 'cancel') await onCancelFuture();
            else if (confirmAction === 'entire') await onDeleteEntirely();
            else if (confirmAction === 'single') await onDeleteSingle();
        } finally {
            setIsDeleting(false);
        }
    };

    const getConfirmText = () => {
        if (confirmAction === 'cancel') return t('modal_del_sub_opt1_desc');
        if (confirmAction === 'entire') return t('modal_del_sub_opt2_desc');
        if (confirmAction === 'single') return t('modal_del_sub_opt3_desc');
        return '';
    };

    const getConfirmTitle = () => {
        if (confirmAction === 'cancel') return t('modal_del_sub_opt1_title');
        if (confirmAction === 'entire') return t('modal_del_sub_opt2_title');
        if (confirmAction === 'single') return t('modal_del_sub_opt3_title');
        return '';
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
        }} onClick={onClose}>
            <div
                className="glass-panel pop-in"
                style={{
                    width: '100%',
                    maxWidth: '450px',
                    padding: '24px',
                    borderRadius: '24px',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '20px'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 600 }}>
                        {!confirmAction ? t('modal_del_sub_title') || 'Delete Subscription' : t('modal_del_sub_confirm_title') || 'Confirm Action'}
                    </h3>
                    <button onClick={onClose} className="btn-icon" style={{ background: 'rgba(255,255,255,0.1)', padding: '6px', borderRadius: '50%' }}>
                        <X size={20} color="var(--text-secondary)" />
                    </button>
                </div>

                {!confirmAction ? (
                    <div className="action-cards" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

                        {/* OPTION 3: DELETE SINGLE */}
                        <button
                            onClick={() => setConfirmAction('single')}
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '16px',
                                background: 'rgba(56, 189, 248, 0.05)',
                                border: '1px solid rgba(56, 189, 248, 0.2)',
                                padding: '16px',
                                borderRadius: '16px',
                                textAlign: 'left',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                width: '100%'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(56, 189, 248, 0.1)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(56, 189, 248, 0.05)'}
                        >
                            <div style={{ background: 'rgba(56, 189, 248, 0.2)', padding: '10px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Scissors size={24} color="#38bdf8" />
                            </div>
                            <div style={{ flex: 1 }}>
                                <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: 600, color: '#38bdf8' }}>
                                    {t('modal_del_sub_opt3_title') || 'Delete Only This Payment'}
                                </h4>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                    {t('modal_del_sub_opt3_desc') || 'Deletes only this specific projected payment. Keeps past history and future projections intact.'}
                                </p>
                            </div>
                        </button>

                        {/* OPTION 1: CANCEL FUTURE */}
                        <button
                            onClick={() => setConfirmAction('cancel')}
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '16px',
                                background: 'rgba(139, 92, 246, 0.1)',
                                border: '1px solid rgba(139, 92, 246, 0.3)',
                                padding: '16px',
                                borderRadius: '16px',
                                textAlign: 'left',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                width: '100%'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(139, 92, 246, 0.2)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(139, 92, 246, 0.1)'}
                        >
                            <div style={{ background: 'var(--primary-violet)', padding: '10px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <CalendarX size={24} color="#fff" />
                            </div>
                            <div style={{ flex: 1 }}>
                                <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: 600, color: '#fff' }}>
                                    {t('modal_del_sub_opt1_title') || 'Cancel Subscription'}
                                </h4>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                    {t('modal_del_sub_opt1_desc') || 'Cancels all uncollected expenses from this subscription from now on and stops adding future ones.'}
                                </p>
                            </div>
                        </button>

                        {/* OPTION 2: DELETE ENTIRELY */}
                        <button
                            onClick={() => setConfirmAction('entire')}
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '16px',
                                background: 'rgba(239, 68, 68, 0.05)',
                                border: '1px solid rgba(239, 68, 68, 0.2)',
                                padding: '16px',
                                borderRadius: '16px',
                                textAlign: 'left',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                width: '100%'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.05)'}
                        >
                            <div style={{ background: 'rgba(239, 68, 68, 0.2)', padding: '10px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Trash2 size={24} color="#ef4444" />
                            </div>
                            <div style={{ flex: 1 }}>
                                <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: 600, color: '#ef4444' }}>
                                    {t('modal_del_sub_opt2_title') || 'Delete Entirely'}
                                </h4>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                    {t('modal_del_sub_opt2_desc') || 'Permanently deletes this subscription and removes all its past and future history.'}
                                </p>
                            </div>
                        </button>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '10px 0' }}>
                        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '20px', borderRadius: '16px', border: '1px solid var(--border-light)' }}>
                            <h4 style={{ margin: '0 0 12px 0', fontSize: '18px', fontWeight: 600, color: confirmAction === 'entire' ? '#ef4444' : 'var(--text-primary)' }}>
                                {getConfirmTitle()}
                            </h4>
                            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                                {getConfirmText()}
                            </p>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                onClick={() => setConfirmAction(null)}
                                className="btn"
                                disabled={isDeleting}
                                style={{ flex: 1, background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)', padding: '14px', borderRadius: '12px' }}
                            >
                                {t('cancel') || 'Cancel'}
                            </button>
                            <button
                                onClick={handleProceed}
                                className="btn"
                                disabled={isDeleting}
                                style={{ flex: 1, background: confirmAction === 'entire' ? '#ef4444' : 'var(--primary-violet)', color: '#fff', padding: '14px', borderRadius: '12px', fontWeight: 600, opacity: isDeleting ? 0.7 : 1, cursor: isDeleting ? 'not-allowed' : 'pointer' }}
                            >
                                {isDeleting ? (t('loading') || 'Borrando...') : (t('modal_del_sub_confirm_proceed') || 'Proceed')}
                            </button>
                        </div>
                    </div>
                )}

                {!confirmAction && (
                    <button
                        onClick={onClose}
                        className="btn"
                        style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)', padding: '14px', borderRadius: '12px', marginTop: '8px' }}
                    >
                        {t('cancel') || 'Cancel'}
                    </button>
                )}
            </div>
        </div>
    );
}
