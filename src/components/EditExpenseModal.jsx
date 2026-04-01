import React, { useState } from 'react';
import { db, auth } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import ExpenseForm from './ExpenseForm';
import { useLanguage } from '../contexts/LanguageContext';
import { incrementCategoryUsageByName, decrementCategoryUsageByName } from '../services/categoryService';
import { incrementPaymentTypeUsageByName, decrementPaymentTypeUsageByName } from '../services/paymentService';
import { incrementCurrencyUsageByCode, decrementCurrencyUsageByCode } from '../services/currencyService';
import { updateWalletExpense } from '../services/walletService';
import { WheelPicker } from './WheelPicker';

export default function EditExpenseModal({ userId, expense, onClose, collectionPath = 'expenses' }) {
    const { t } = useLanguage();
    const [loading, setLoading] = useState(false);
    const [localError, setLocalError] = useState(null);

    // Determinar qué tipo de editor de fecha mostrar
    const isLoan = expense?.isLoan;
    const isRecurring = expense?.isSubscription || (expense?.cuotas > 1);
    const today = new Date();
    const maxDay = today.getDate(); // día actual del mes — no permitir futuros

    // State tracks either original date or fallback to today
    const [finalDataDate, setFinalDataDate] = useState(expense?.date || today.toLocaleDateString('en-CA'));

    const formatMonthYear = (dateStr) => {
        if (!dateStr || !dateStr.includes('-')) return '';
        const [year, month] = dateStr.split('-');
        return `${month}/${year}`;
    };

    const handleFormSubmit = async (formDataPayload) => {
        if (!userId || !expense) return;

        // Validaciones fecha
        if (!isLoan) {
            const selectedDate = new Date(finalDataDate);
            const todayDate = new Date(today.toLocaleDateString('en-CA'));

            if (selectedDate > todayDate) {
                setLocalError(t('edit_date_future_error'));
                return;
            }

            if (isRecurring) {
                const selectedDay = parseInt(finalDataDate.split('-')[2]);
                if (selectedDay > maxDay) {
                    setLocalError(t('edit_date_day_error'));
                    return;
                }
            }
        }

        setLoading(true);
        setLocalError(null);
        try {
            // Determine the target ID (if it's a projection, we edit the originalId)
            const targetId = expense.originalId || expense.id;
            const docRef = doc(db, 'users', userId, collectionPath, targetId);

            if (collectionPath === 'walletExpenses') {
                await updateWalletExpense(userId, targetId, { 
                    ...formDataPayload, 
                    date: finalDataDate,
                    time: expense.time || new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
                    walletId: expense.walletId,
                    walletName: expense.walletName
                });
            } else {
                // Clean up UI-only properties before saving to Firebase to prevent DB bloat/schema breaks
                const payload = { ...formDataPayload, date: finalDataDate };
                delete payload.id;
                delete payload.originalId;
                delete payload.isProjected;
                delete payload.monthsForward;
                delete payload.displayDateLabel;
                delete payload.installment;
                delete payload.originalCuotas;
                delete payload.montoTotalTicket;
                delete payload.gastoCompartidoDetalleTicket;
                delete payload.monthOffset;
                delete payload.paymentIcon;
                delete payload.categoryIcon;
                delete payload.currencySymbol;
                delete payload.isPaid;

                const docRef = doc(db, 'users', userId, collectionPath, targetId);
                await updateDoc(docRef, payload);
            }

            // Rebalance usage counts if values were changed during the edit
            // Only rebalance if it's the main 'expenses' collection. Wallets do not affect tracking.
            if (collectionPath === 'expenses') {
                if (!expense.installment || expense.installment.current === 1) {
                    if (formDataPayload.categoria !== expense.categoria) {
                        decrementCategoryUsageByName(expense.categoria, userId).catch(e => console.error(e));
                        incrementCategoryUsageByName(formDataPayload.categoria, userId).catch(e => console.error(e));
                    }
                    if (formDataPayload.tipoPago !== expense.tipoPago) {
                        decrementPaymentTypeUsageByName(expense.tipoPago, userId).catch(e => console.error(e));
                        incrementPaymentTypeUsageByName(formDataPayload.tipoPago, userId).catch(e => console.error(e));
                    }
                    if (formDataPayload.moneda !== expense.moneda) {
                        decrementCurrencyUsageByCode(expense.moneda, userId).catch(e => console.error(e));
                        incrementCurrencyUsageByCode(formDataPayload.moneda, userId).catch(e => console.error(e));
                    }
                }
            }

            if (onClose) onClose();
        } catch (error) {
            console.error('Error updating expense:', error);
            alert(t('status_error') || 'Failed to save. Try again.');
        } finally {
            setLoading(false);
        }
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
                style={{ width: '100%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }}
                onClick={(e) => e.stopPropagation()}
                className="edit-modal-wrapper"
            >
                {!isLoan && (
                    <div className="glass-panel" style={{ padding: '20px', marginBottom: '16px', borderRadius: '24px' }}>
                        {localError && <div style={{ color: '#ef4444', marginBottom: '12px', fontSize: '0.9rem', textAlign: 'center', fontWeight: '500' }}>{localError}</div>}
                        <div className="edit-field-group">
                            <label style={{ display: 'block', color: 'var(--text-secondary)', marginBottom: '12px', fontSize: '0.95rem', fontWeight: 600 }}>{t('edit_date')}</label>

                            {isRecurring ? (
                                <div className="edit-day-selector" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
                                    <span className="edit-day-context">
                                        {formatMonthYear(finalDataDate)}
                                    </span>
                                    <div style={{ width: '80px', flexShrink: 0 }}>
                                        <WheelPicker
                                            value={parseInt(finalDataDate.split('-')[2]) || 1}
                                            onChange={(newDay) => {
                                                const [year, month] = finalDataDate.split('-');
                                                const paddedDay = String(Math.min(Math.max(1, newDay), maxDay)).padStart(2, '0');
                                                setFinalDataDate(`${year}-${month}-${paddedDay}`);
                                            }}
                                            max={maxDay}
                                            height={90}
                                            itemHeight={30}
                                        />
                                    </div>
                                    <span className="edit-day-label">{t('edit_day_of_month')}</span>
                                </div>
                            ) : (
                                <input
                                    type="date"
                                    value={finalDataDate}
                                    max={today.toLocaleDateString('en-CA')}
                                    onChange={(e) => setFinalDataDate(e.target.value)}
                                    className="edit-date-input"
                                />
                            )}
                        </div>
                    </div>
                )}

                <ExpenseForm
                    initialData={expense}
                    onSubmit={handleFormSubmit}
                    onCancel={onClose}
                    loading={loading}
                    userId={userId}
                    isWalletMode={collectionPath === 'walletExpenses'}
                />
            </div>
        </div>
    );
}
