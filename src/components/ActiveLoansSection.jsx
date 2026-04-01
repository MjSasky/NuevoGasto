import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronDown, AlertCircle } from 'lucide-react';
import { registerPayment, deleteLoan } from '../services/loanService';
import LoanCard from './LoanCard';
import AddPaymentModal from './AddPaymentModal';
import './ActiveLoansSection.css';

export default function ActiveLoansSection({ userId, loans, expenses }) {
    const { t } = useLanguage();
    const [expanded, setExpanded] = useState(false);
    const [selectedLoanForPayment, setSelectedLoanForPayment] = useState(null);
    const [loanToDelete, setLoanToDelete] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!loans || loans.length === 0) return null;

    const handleConfirmPayment = async (amount) => {
        if (!selectedLoanForPayment || !userId) return;
        setIsSubmitting(true); // Assuming setIsPayingState was a typo and should be setIsSubmitting
        try {
            await registerPayment(userId, selectedLoanForPayment, amount);
            setSelectedLoanForPayment(null);
        } catch (error) {
            console.error('Error registering payment:', error);
            alert('Error al registrar pago. Por favor, reintenta.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!loanToDelete || !userId) return;
        setIsSubmitting(true); // Assuming setIsDeletingState was a typo and should be setIsSubmitting
        try {
            await deleteLoan(userId, loanToDelete);
            setLoanToDelete(null);
        } catch (error) {
            console.error('Error deleting loan:', error);
            alert('Error al borrar préstamo. Por favor, reintenta.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="active-loans-section">
            <div className="loans-header" onPointerDown={() => setExpanded(!expanded)} style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}>
                <div className="loans-title">
                    {t('active_loans') || 'Préstamos activos'}
                    <span className="loans-badge">{loans.length}</span>
                </div>
                <ChevronDown className={`expand-icon ${expanded ? 'expanded' : ''}`} size={20} />
            </div>

            {expanded && (
                <div className="loans-list">
                    {loans.map(loan => (
                        <LoanCard
                            key={loan.id}
                            loan={loan}
                            onAddPayment={(l) => setSelectedLoanForPayment(l)}
                            onDelete={(l) => setLoanToDelete(l)}
                        />
                    ))}
                </div>
            )}

            {selectedLoanForPayment && (
                <AddPaymentModal
                    loan={selectedLoanForPayment}
                    onClose={() => setSelectedLoanForPayment(null)}
                    onConfirm={handleConfirmPayment}
                    isSubmitting={isSubmitting}
                />
            )}

            {loanToDelete && (
                <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onPointerDown={() => setLoanToDelete(null)}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }} onPointerDown={(e) => e.stopPropagation()}>
                        <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                            <AlertCircle size={42} />
                        </div>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem' }}>Eliminar Préstamo</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
                            <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                            <span>
                                ¿Estás seguro de que quieres borrar el préstamo de {loanToDelete.deudor}? Se borrará del historial y el monto desaparecerá.
                            </span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                className="btn-secondary"
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                                onPointerDown={() => setLoanToDelete(null)}
                                disabled={isSubmitting}
                            >
                                Cancelar
                            </button>
                            <button
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: '#ef4444', color: 'white', border: 'none', cursor: isSubmitting ? 'not-allowed' : 'pointer', opacity: isSubmitting ? 0.7 : 1, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                                onPointerDown={handleConfirmDelete}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Borrando...' : 'Eliminar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
