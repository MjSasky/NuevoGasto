import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { getCurrencySymbol, formatCurrencyWithSymbol } from '../utils/currencies';
import { X } from 'lucide-react';

export default function AddPaymentModal({ loan, onClose, onConfirm, isSubmitting }) {
    const { t } = useLanguage();

    // Default to the full remaining amount
    const [amountStr, setAmountStr] = useState(loan.montoRestante.toString().replace('.', ','));
    const [error, setError] = useState('');

    const formatCurrencyInput = (val, prevVal = '') => {
        if (!val) return '';
        let newVal = val.toString();

        let rawValue = newVal.replace(/\./g, '');
        rawValue = rawValue.replace(/[^\d,]/g, '');

        const firstCommaIdx = rawValue.indexOf(',');
        if (firstCommaIdx !== -1) {
            const before = rawValue.slice(0, firstCommaIdx + 1);
            const after = rawValue.slice(firstCommaIdx + 1).replace(/,/g, '');
            rawValue = before + after;
        }

        const parts = rawValue.split(',');
        let integerPart = parts[0];
        let decimalPart = parts.length > 1 ? parts[1].slice(0, 2) : undefined;

        if (integerPart) {
            integerPart = integerPart.replace(/^0+(?=\d)/, '');
            if (integerPart === '') integerPart = '0';
            integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        }

        if (decimalPart !== undefined) {
            return `${integerPart},${decimalPart}`;
        }
        if (newVal.endsWith(',')) {
            return `${integerPart},`;
        }
        return integerPart;
    };

    const parseCurrencyToFloat = (val) => {
        if (!val) return 0;
        const stringVal = val.toString().replace(/\./g, '').replace(',', '.');
        return parseFloat(stringVal) || 0;
    };

    const handleAmountChange = (e) => {
        setError('');
        const val = e.target.value;
        const formatted = formatCurrencyInput(val, amountStr);
        setAmountStr(formatted);
    };

    const handleSubmit = () => {
        const floatVal = parseCurrencyToFloat(amountStr);
        if (floatVal <= 0) {
            setError(t('invalid_amount') || 'Monto inválido');
            return;
        }
        if (floatVal > loan.montoRestante) {
            setError('El monto supera lo restante');
            return;
        }
        onConfirm(floatVal);
    };

    return (
        <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onPointerDown={onClose}>
            <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }} onPointerDown={(e) => e.stopPropagation()}>
                <button className="modal-close" onPointerDown={onClose} style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}>
                    <X size={24} />
                </button>
                <h3 style={{ margin: '0 0 16px 0', fontSize: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    {t('register_payment') || 'Registrar devolución'}
                </h3>

                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '20px' }}>
                    ¿Cuánto te devolvió {loan.deudor}?
                </p>

                <div className="massive-input-wrapper amount-value" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '16px' }}>
                    <span style={{ fontSize: '1.5rem', marginRight: getCurrencySymbol(loan.moneda) === '$' ? '2px' : '8px', opacity: 0.5 }}>
                        {getCurrencySymbol(loan.moneda)}
                    </span>
                    <input
                        type="text"
                        value={amountStr}
                        onChange={handleAmountChange}
                        placeholder="0,00"
                        autoFocus
                        inputMode="decimal"
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'inherit',
                            fontSize: '2.5rem',
                            fontWeight: 'inherit',
                            width: `${Math.max(amountStr.length, 4)}ch`,
                            maxWidth: '100%',
                            textAlign: 'center',
                            outline: 'none',
                            padding: 0
                        }}
                    />
                </div>

                <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '24px' }}>
                    Sugerido: el saldo restante es {formatCurrencyWithSymbol(loan.montoRestante, loan.moneda)}
                </div>

                {error && (
                    <div style={{ color: '#ef4444', fontSize: '0.875rem', textAlign: 'center', marginBottom: '16px' }}>
                        {error}
                    </div>
                )}

                <div style={{ display: 'flex', gap: '12px' }}>
                    <button onPointerDown={onClose} className="btn-secondary" style={{ flex: 1, padding: '12px', borderRadius: '12px', background: 'var(--bg-dark)', color: 'var(--text-primary)', border: 'none', fontWeight: 600, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}>
                        {t('cancel') || 'Cancelar'}
                    </button>
                    <button
                        onPointerDown={handleSubmit}
                        disabled={isSubmitting || !amountStr}
                        style={{ flex: 1, padding: '12px', borderRadius: '12px', background: '#10b981', color: 'white', border: 'none', fontWeight: 600, opacity: (isSubmitting || !amountStr) ? 0.6 : 1, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                    >
                        {isSubmitting ? '...' : (t('Confirm') || 'Confirmar')}
                    </button>
                </div>
            </div>
        </div>
    );
}
