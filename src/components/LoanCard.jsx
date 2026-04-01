import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrencyWithSymbol } from '../utils/currencies';
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import './ActiveLoansSection.css';

export default function LoanCard({ loan, onAddPayment, onDelete }) {
    const { t } = useLanguage();
    const [historyOpen, setHistoryOpen] = useState(false);

    const isMobile = window.innerWidth <= 768;
    const progressPercent = Math.min(100, Math.max(0, ((loan.montoTotal - loan.montoRestante) / loan.montoTotal) * 100));

    const formatDateStr = (dateStr) => {
        if (!dateStr) return '';
        const [year, month, day] = dateStr.split('-');
        return `${day}/${month}/${year}`;
    };

    return (
        <div className="loan-card">
            <div className="loan-header">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <h4 className="loan-deudor" style={{ margin: 0 }}>{loan.deudor}</h4>
                        <span className={`currency-pill cur-${(loan.moneda || 'ARS').toLowerCase()}`} style={{ padding: '2px 6px', fontSize: '10px' }}>{loan.moneda || 'ARS'}</span>
                    </div>
                    {loan.fechaDevolucion && (
                        <div className="loan-date">
                            {(() => {
                                const expiryObj = new Date(loan.fechaDevolucion + 'T12:00:00');
                                const now = new Date();
                                now.setHours(0, 0, 0, 0);
                                const isOverdue = expiryObj < now;
                                return (
                                    <>
                                        Vence: {formatDateStr(loan.fechaDevolucion)}
                                        {isOverdue && (
                                            <span style={{ marginLeft: '6px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', padding: '2px 6px', borderRadius: '6px', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                                                Vencido
                                            </span>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                    )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button onPointerDown={() => onAddPayment(loan)} className="btn-add-payment" style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}>
                        <Plus size={isMobile ? 18 : 16} /> {!isMobile && t('add_payment')}
                    </button>
                    <button onPointerDown={() => onDelete(loan)} className="btn-delete-loan" style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}>
                        <Trash2 size={isMobile ? 18 : 16} />
                    </button>
                </div>
            </div>

            <div className="loan-amounts">
                <div className="amount-row">
                    <span className="amount-label">{t('remaining') || 'Restante'}</span>
                    <span className="amount-value remaining">
                        {formatCurrencyWithSymbol(loan.montoRestante, loan.moneda, false)}
                    </span>
                </div>
                <div className="amount-row" style={{ marginTop: '-4px' }}>
                    <span className="amount-label" style={{ opacity: 0.6 }}>{t('full_amount') || 'Total'}</span>
                    <span className="amount-value full" style={{ fontSize: '0.85rem' }}>
                        {formatCurrencyWithSymbol(loan.montoTotal, loan.moneda, false)}
                    </span>
                </div>
                <div className="loan-progress">
                    <div className="progress-bar" style={{ width: `${progressPercent}%` }}></div>
                </div>
            </div>

            {loan.pagos && loan.pagos.length > 0 && (
                <div className="loan-history-wrapper">
                    <div
                        className="history-title"
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', margin: 0, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                        onPointerDown={() => setHistoryOpen(!historyOpen)}
                    >
                        <span>Historial de pagos ({loan.pagos.length})</span>
                        {historyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </div>
                    {historyOpen && (
                        <div style={{ marginTop: '8px' }}>
                            {loan.pagos.map((pago, idx) => (
                                <div key={idx} className="history-item">
                                    <span className="history-date">{formatDateStr(pago.date)}</span>
                                    <span className="history-amount">+{formatCurrencyWithSymbol(pago.monto, loan.moneda)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
