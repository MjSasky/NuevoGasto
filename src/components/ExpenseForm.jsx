import { useState, useEffect, useRef } from 'react';
import CategorySelect from './CategorySelect';
import CurrencySelect from './CurrencySelect';
import PaymentTypeSelect from './PaymentTypeSelect';
import './ExpenseForm.css';
import { useLanguage } from '../contexts/LanguageContext';
import { getCurrencySymbol } from '../utils/currencies';
import { useCategories } from '../hooks/useCategories';
import { X } from 'lucide-react';

export default function ExpenseForm({ userId, onSubmit, loading, location, initialData, onCancel, walletSlot, isWalletMode = false }) {
    const { t } = useLanguage();
    const { categories } = useCategories(userId);

    const formatCurrencyInput = (val, prevVal = '') => {
        if (!val) return '';
        let newVal = val.toString();

        // Single keypress diff: if a new character was added and it's a dot, convert it to a comma
        if (newVal.length === prevVal.length + 1) {
            for (let i = 0; i < newVal.length; i++) {
                if (newVal[i] !== prevVal[i]) {
                    if (newVal[i] === '.') {
                        newVal = newVal.slice(0, i) + ',' + newVal.slice(i + 1);
                    }
                    break;
                }
            }
        } else if (newVal.length > prevVal.length + 1) {
            // Paste logic fallback
            const dots = newVal.match(/\./g);
            if (!newVal.includes(',') && dots && dots.length === 1) {
                const afterDot = newVal.split('.')[1];
                if (afterDot.length <= 2) {
                    newVal = newVal.replace('.', ',');
                }
            }
        }

        // Strip remaining dots, as they are formatting artifacts
        let rawValue = newVal.replace(/\./g, '');
        // Keep only digits and commas
        rawValue = rawValue.replace(/[^\d,]/g, '');

        // Ensure only one comma exists (the primary decimal separator)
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

    const [formData, setFormData] = useState(() => {
        if (initialData) {
            let initialMonto = initialData.montoTotal;

            if (initialData.gastoCompartido === 'Yes') {
                initialMonto = initialData.montoTotalTicket || initialData.montoTotal;
            }

            return {
                nota: initialData.nota || '',
                tipoPago: initialData.tipoPago || '',
                montoTotal: initialMonto ? formatCurrencyInput(initialMonto.toString().replace('.', ',')) : '',
                moneda: initialData.moneda || '',
                gastoCompartido: initialData.gastoCompartido || 'No',
                categoria: initialData.categoria || '',
                cuotas: (initialData.isSubscription || initialData.isLoan) ? '1' : (initialData.cuotas ? initialData.cuotas.toString() : '1'),
                isSubscription: initialData.isSubscription || false,
                subscriptionExpiry: initialData.subscriptionExpiry || '',
                subscriptionFrequency: initialData.subscriptionFrequency || 'monthly',
                isPrestamo: initialData.isLoan || false,
                deudor: initialData.deudor || '',
                fechaDevolucion: initialData.fechaDevolucion || ''
            };
        }

        const savedTipoPago = localStorage.getItem('finance_offline_most_used_tipoPago');
        const savedCategoria = localStorage.getItem('finance_offline_most_used_categoria');
        const savedMoneda = localStorage.getItem('finance_pref_moneda');
        return {
            nota: '',
            tipoPago: savedTipoPago || '',
            montoTotal: '',
            moneda: savedMoneda || '',
            gastoCompartido: 'No',
            categoria: savedCategoria || '',
            cuotas: '1',
            isSubscription: false,
            subscriptionExpiry: '',
            subscriptionFrequency: 'monthly',
            isPrestamo: false,
            deudor: '',
            fechaDevolucion: ''
        };
    });

    const [localError, setLocalError] = useState(null);
    const [showOtros, setShowOtros] = useState(false);
    const useMoreBtnPref = (() => {
        const saved = localStorage.getItem('finance_pref_use_more_btn');
        if (saved !== null) return saved === 'true';
        // Old users keep their preference (implicitly true if they have history)
        return localStorage.getItem('finance_offline_most_used_categoria') !== null;
    })();
    const [tooltipVisible, setTooltipVisible] = useState(false);

    const [mySpend, setMySpend] = useState(() => {
        if (initialData && initialData.gastoCompartido === 'Yes') {
            return formatCurrencyInput(initialData.montoTotal.toString().replace('.', ','));
        }
        return '';
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData(prev => {
            let updated = { ...prev, [name]: name === 'isSubscription' ? e.target.checked : value };

            if (name === 'isSubscription' && e.target.checked) {
                updated.cuotas = '1';
                updated.isPrestamo = false;
            } else if (name === 'isPrestamo') {
                updated.isPrestamo = e.target.checked;
                if (e.target.checked) {
                    updated.cuotas = '1';
                    updated.isSubscription = false;
                    updated.gastoCompartido = 'No';
                } else {
                    // Reset to most used category immediately
                    updated.categoria = categories?.[0]?.name || 'Varios';
                }
            } else if (name === 'cuotas' && value !== '1') {
                updated.isSubscription = false;
                updated.isPrestamo = false;
                updated.subscriptionExpiry = '';
                updated.subscriptionFrequency = 'monthly'; // Reset frequency when switching to installments
            }

            if (name === 'isSubscription' && !e.target.checked) {
                updated.subscriptionExpiry = '';
                updated.subscriptionFrequency = 'monthly'; // Reset frequency when turning off subscription
            }

            return updated;
        });

        // Reset sub-fields if the parent dropdown changes
        if (name === 'gastoCompartido' && value === 'No') setMySpend('');
    };

    const formBottomRef = useRef(null);

    // Auto-scroll to newly revealed fields when toggles change
    useEffect(() => {
        if (formData.gastoCompartido === 'Yes' || formData.cuotas !== '1' || formData.isSubscription || showOtros || formData.isPrestamo) {
            // Give React a tick to render the new DOM elements before scrolling
            setTimeout(() => {
                formBottomRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'end'
                });
            }, 50);
        }
    }, [formData.gastoCompartido, formData.cuotas, formData.isSubscription, formData.isPrestamo]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const numericMontoTotal = parseCurrencyToFloat(formData.montoTotal);

        if (!numericMontoTotal || numericMontoTotal === 0) {
            setLocalError(t('error_zero_amount'));
            return;
        }

        let montoADevolver = null;
        let miGasto = null;
        if (formData.gastoCompartido === 'Yes' && formData.montoTotal && mySpend) {
            miGasto = parseCurrencyToFloat(mySpend);
            if (miGasto > numericMontoTotal) {
                alert(t('validation_mi_gasto_exceeds_total') || 'Your share cannot exceed the original ticket total.');
                return;
            }
            montoADevolver = numericMontoTotal - miGasto;
        }

        let finalCuotas = parseInt(formData.cuotas, 10);
        let finalIsSubscription = formData.isSubscription;
        let finalIsPrestamo = formData.isPrestamo;

        // Prevent both from being active
        if (finalIsSubscription || finalIsPrestamo) {
            finalCuotas = 1;
            if (finalIsPrestamo) finalIsSubscription = false; // Priority
        } else if (finalCuotas > 1) {
            finalIsSubscription = false;
            finalIsPrestamo = false;
        }

        let expenseData = {
            montoTotal: formData.gastoCompartido === 'Yes' ? miGasto : numericMontoTotal,
            categoria: finalIsPrestamo ? 'Préstamo' : formData.categoria,
            moneda: formData.moneda,
            tipoPago: formData.tipoPago,
            nota: formData.nota || '',
            gastoCompartido: formData.gastoCompartido,
            cuotas: finalCuotas,
            createdAt: initialData?.createdAt || new Date(),
            isSubscription: finalIsSubscription,
            subscriptionFrequency: finalIsSubscription ? formData.subscriptionFrequency : null,
            subscriptionExpiry: finalIsSubscription && formData.subscriptionExpiry ? formData.subscriptionExpiry : null,
            isLoan: finalIsPrestamo,
            deudor: finalIsPrestamo ? formData.deudor : null,
            fechaDevolucion: finalIsPrestamo ? formData.fechaDevolucion : null,
            // Attach the instantly available background location
            location: location || null
        };

        if (formData.gastoCompartido === 'Yes') {
            // Use the already calculated miGasto and montoADevolver
            expenseData = {
                ...expenseData,
                montoTotalTicket: numericMontoTotal, // The full ticket amount
                gastoCompartidoDetalle: {
                    miGasto: miGasto,
                    montoADevolver: montoADevolver
                }
            };
        } else {
            expenseData.gastoCompartidoDetalle = null;
            expenseData.montoTotalTicket = null;
        };

        // Save preferences to localStorage for future use
        localStorage.setItem('finance_pref_moneda', formData.moneda);

        onSubmit(expenseData);
    };

    return (
        <form className="page--fixed expense-form-container pop-in home-page" onSubmit={handleSubmit}>
            {/* BIG AMOUNT HEADER CARD */}
            <div className="amount-hero-card glass-panel total-card" style={{ position: 'relative' }}>
                {walletSlot && (
                    <div className="wallet-selector-wrapper">
                        {walletSlot}
                    </div>
                )}
                <div className="amount-hero-content">
                    <div className="amount-label" style={{ color: 'var(--text-secondary)', fontWeight: 500, marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                        {t('label_amount') || 'Monto'}
                        <div className="currency-selector" style={{ background: 'var(--bg-dark)', borderRadius: '20px', padding: '2px 8px' }}>
                            <CurrencySelect
                                userId={userId}
                                name="moneda"
                                value={formData.moneda}
                                onChange={handleChange}
                                minimal={true}
                            />
                        </div>
                    </div>

                <div className="massive-input-wrapper amount-value" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--text-primary)' }}>
                    <span style={{ fontSize: '0.8em', marginRight: getCurrencySymbol(formData.moneda || 'ARS') === '$' ? '2px' : '8px', opacity: 0.5 }}>{getCurrencySymbol(formData.moneda || 'ARS')}</span>
                    <input
                        type="text"
                        id="montoTotal"
                        name="montoTotal"
                        value={formData.montoTotal}
                        onChange={(e) => {
                            setLocalError(null);
                            const formatted = formatCurrencyInput(e.target.value, formData.montoTotal);
                            setFormData(prev => ({ ...prev, montoTotal: formatted }));
                        }}
                        placeholder="0,00"
                        required
                        inputMode="decimal"
                        pattern="[0-9,\.]*"
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'inherit',
                            fontSize: 'inherit',
                            fontWeight: 'inherit',
                            width: `${Math.max(formData.montoTotal.length, 4)}ch`,
                            maxWidth: '100%',
                            textAlign: 'center',
                            outline: 'none',
                            padding: 0
                        }}
                    />
                </div>
            </div>
        </div>

        {localError && (
                <div className="expense-form-error">
                    {localError}
                </div>
            )}

            {/* DETAILS FORM */}
            <div className="expense-details-form form-section">
                <div className="glass-panel" style={{ padding: '16px', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: 'inherit' }}>
                    <div className="input-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div className="input-group" style={formData.isPrestamo ? { opacity: 0.4, pointerEvents: 'none' } : {}}>
                            <label style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_category')}</label>
                            <CategorySelect userId={userId} name="categoria" value={formData.isPrestamo ? 'Préstamo' : formData.categoria} onChange={handleChange} />
                        </div>
                        <div className="input-group">
                            <label style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_payment')}</label>
                            <PaymentTypeSelect userId={userId} name="tipoPago" value={formData.tipoPago} onChange={handleChange} />
                        </div>
                    </div>

                    <div className="input-group">
                        <label htmlFor="nota" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_note')}</label>
                        <input type="text" id="nota" name="nota" value={formData.nota} onChange={handleChange} placeholder={t('note_placeholder')} style={{ width: '100%', padding: '10px 14px', background: 'var(--input-bg)', border: '1px solid var(--border-light)', borderRadius: '12px', color: 'var(--text-primary)' }} />
                    </div>

                    <div className={`toggle-group toggles-grid ${window.innerWidth <= 768 && !useMoreBtnPref ? 'mobile-flat' : ''}`}>
                        {window.innerWidth > 768 || !useMoreBtnPref ? (
                            <>
                                <div className="input-group" style={{ position: 'relative', minWidth: 0 }}>
                                    <div className="toggle-btn" style={{ background: formData.cuotas !== '1' ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.cuotas !== '1' ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.cuotas !== '1' ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', fontWeight: formData.cuotas !== '1' ? '600' : 'normal', userSelect: 'none', position: 'relative', pointerEvents: 'none', height: '42px', fontSize: '13px', opacity: (formData.isSubscription || formData.isPrestamo) ? 0.4 : 1 }}>
                                        {formData.cuotas === '1' ? t('label_installments') : `${t('label_installments')}: ${formData.cuotas}`}
                                    </div>
                                    <select id="cuotas" name="cuotas" value={formData.cuotas} onChange={handleChange} disabled={formData.isSubscription || formData.isPrestamo} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: (formData.isSubscription || formData.isPrestamo) ? 'default' : 'pointer', appearance: 'none', zIndex: 10 }}>
                                        <option value="1">{t('label_installments')}</option>
                                        {Array.from({ length: 23 }, (_, i) => (
                                            <option key={i + 2} value={i + 2}>{i + 2}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="input-group" style={{ minWidth: 0, opacity: (formData.cuotas !== '1' || formData.isPrestamo) ? 0.4 : 1, pointerEvents: (formData.cuotas !== '1' || formData.isPrestamo) ? 'none' : 'auto' }}>
                                    <div className="toggle-btn" onClick={() => { handleChange({ target: { name: 'isSubscription', checked: !formData.isSubscription } }); }} style={{ background: formData.isSubscription ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.isSubscription ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.isSubscription ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', fontWeight: formData.isSubscription ? '600' : 'normal', userSelect: 'none', touchAction: 'manipulation', height: '42px', fontSize: '13px' }}>
                                        {t('isSubscription')}
                                    </div>
                                </div>

                                <div className="input-group" style={{ minWidth: 0, opacity: formData.isPrestamo ? 0.4 : 1, pointerEvents: formData.isPrestamo ? 'none' : 'auto' }}>
                                    <div className={`toggle-btn ${isWalletMode ? 'disabled-wallet' : ''}`} onClick={() => { if(!isWalletMode) handleChange({ target: { name: 'gastoCompartido', value: formData.gastoCompartido === 'Yes' ? 'No' : 'Yes' } }); }} style={{ background: formData.gastoCompartido === 'Yes' ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.gastoCompartido === 'Yes' ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.gastoCompartido === 'Yes' ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: isWalletMode ? 'not-allowed' : 'pointer', transition: 'all 0.2s', fontWeight: formData.gastoCompartido === 'Yes' ? '600' : 'normal', userSelect: 'none', touchAction: 'manipulation', height: '42px', fontSize: '13px', gap: '6px' }} disabled={isWalletMode}>
                                        <span>{window.innerWidth > 768 ? t('label_shared') : t('label_shared_mobile')}</span>
                                        {window.innerWidth > 768 && (
                                            <div
                                                className="info-tooltip-container"
                                                onMouseEnter={() => setTooltipVisible(true)}
                                                onMouseLeave={() => setTooltipVisible(false)}
                                            >
                                                <div className="info-text-btn custom-i-btn" style={{ fontSize: '14px', lineHeight: 1, padding: 0, pointerEvents: 'none' }}>ⓘ</div>
                                                <div className="info-tooltip-text" style={{ whiteSpace: 'normal', transform: 'translateX(-50%)', bottom: '150%', left: '50%', textAlign: 'center', width: '200px', opacity: tooltipVisible ? 1 : 0, visibility: tooltipVisible ? 'visible' : 'hidden', transition: 'opacity 0.2s, visibility 0.2s', pointerEvents: 'none' }}>
                                                    {t('profile_shared_info')}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="input-group" style={{ minWidth: 0 }}>
                                    <div className={`toggle-btn ${isWalletMode ? 'disabled-wallet' : ''}`} onClick={() => {
                                        if (isWalletMode || formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') return;
                                        const nextVal = !formData.isPrestamo;
                                        setFormData(prev => {
                                            let updated = { ...prev, isPrestamo: nextVal, categoria: nextVal ? 'Préstamo' : (categories?.[0]?.name || 'Varios') };
                                            if (nextVal) {
                                                updated.cuotas = '1';
                                                updated.isSubscription = false;
                                                updated.gastoCompartido = 'No';
                                            }
                                            return updated;
                                        });
                                    }} style={{ background: formData.isPrestamo ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.isPrestamo ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.isPrestamo ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: (isWalletMode || formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') ? 'not-allowed' : 'pointer', transition: 'all 0.2s', fontWeight: formData.isPrestamo ? '600' : 'normal', userSelect: 'none', height: '42px', fontSize: '13px', opacity: (formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') ? 0.4 : 1, pointerEvents: (isWalletMode || formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') ? 'none' : 'auto' }} disabled={isWalletMode}>
                                        {t('label_loan') || 'Préstamo'}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                {/* COLUMN 1: Cuotas // Préstamo */}
                                {showOtros ? (
                                    <div className="input-group" style={{ minWidth: 0 }}>
                                        <div className={`toggle-btn ${isWalletMode ? 'disabled-wallet' : ''}`} onClick={() => {
                                            if (isWalletMode || formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') return;
                                            const nextVal = !formData.isPrestamo;
                                            setFormData(prev => {
                                                let updated = { ...prev, isPrestamo: nextVal, categoria: nextVal ? 'Préstamo' : (categories?.[0]?.name || 'Varios') };
                                                if (nextVal) {
                                                    updated.cuotas = '1';
                                                    updated.isSubscription = false;
                                                    updated.gastoCompartido = 'No';
                                                }
                                                return updated;
                                            });
                                        }} style={{ background: formData.isPrestamo ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.isPrestamo ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.isPrestamo ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: (isWalletMode || formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') ? 'not-allowed' : 'pointer', transition: 'all 0.2s', fontWeight: formData.isPrestamo ? '600' : 'normal', userSelect: 'none', height: '42px', fontSize: '13px', opacity: (formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') ? 0.4 : 1, pointerEvents: (isWalletMode || formData.isSubscription || formData.cuotas !== '1' || formData.gastoCompartido === 'Yes') ? 'none' : 'auto' }} disabled={isWalletMode}>
                                            {t('label_loan') || 'Préstamo'}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="input-group" style={{ position: 'relative', minWidth: 0 }}>
                                        <div className="toggle-btn" style={{ background: formData.cuotas !== '1' ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.cuotas !== '1' ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.cuotas !== '1' ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', fontWeight: formData.cuotas !== '1' ? '600' : 'normal', userSelect: 'none', position: 'relative', pointerEvents: 'none', height: '42px', fontSize: '13px', opacity: (formData.isSubscription || formData.isPrestamo) ? 0.4 : 1 }}>
                                            {formData.cuotas === '1' ? t('label_installments') : `${t('label_installments')}: ${formData.cuotas}`}
                                        </div>
                                        <select id="cuotas" name="cuotas" value={formData.cuotas} onChange={handleChange} disabled={formData.isSubscription || formData.isPrestamo} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: (formData.isSubscription || formData.isPrestamo) ? 'default' : 'pointer', appearance: 'none', zIndex: 10 }}>
                                            <option value="1">{t('label_installments')}</option>
                                            {Array.from({ length: 23 }, (_, i) => (
                                                <option key={i + 2} value={i + 2}>{i + 2}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {/* COLUMN 2: Suscripción // Gasto Compartido */}
                                {showOtros ? (
                                    <div className="input-group" style={{ minWidth: 0, opacity: formData.isPrestamo ? 0.4 : 1, pointerEvents: formData.isPrestamo ? 'none' : 'auto' }}>
                                        <div className={`toggle-btn ${isWalletMode ? 'disabled-wallet' : ''}`} onClick={() => { if(!isWalletMode) handleChange({ target: { name: 'gastoCompartido', value: formData.gastoCompartido === 'Yes' ? 'No' : 'Yes' } }); }} style={{ background: formData.gastoCompartido === 'Yes' ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.gastoCompartido === 'Yes' ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.gastoCompartido === 'Yes' ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: isWalletMode ? 'not-allowed' : 'pointer', transition: 'all 0.2s', fontWeight: formData.gastoCompartido === 'Yes' ? '600' : 'normal', userSelect: 'none', touchAction: 'manipulation', height: '42px', fontSize: '13px', gap: '6px' }} disabled={isWalletMode}>
                                            <span>{t('label_shared_mobile')}</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="input-group" style={{ minWidth: 0, opacity: (formData.cuotas !== '1' || formData.isPrestamo) ? 0.4 : 1, pointerEvents: (formData.cuotas !== '1' || formData.isPrestamo) ? 'none' : 'auto' }}>
                                        <div className="toggle-btn" onClick={() => { handleChange({ target: { name: 'isSubscription', checked: !formData.isSubscription } }); }} style={{ background: formData.isSubscription ? 'rgba(139, 92, 246, 0.15)' : 'var(--input-bg)', border: formData.isSubscription ? '1px solid var(--primary-violet)' : '1px solid var(--border-light)', color: formData.isSubscription ? 'var(--primary-violet)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', fontWeight: formData.isSubscription ? '600' : 'normal', userSelect: 'none', touchAction: 'manipulation', height: '42px', fontSize: '13px' }}>
                                            {t('isSubscription')}
                                        </div>
                                    </div>
                                )}

                                {/* COLUMN 3: Otros Toggle */}
                                <div className="input-group" style={{ minWidth: 0 }}>
                                    <div className={`toggle-btn otros-toggle-btn ${showOtros ? 'active' : ''}`} onClick={() => {
                                        if (showOtros) {
                                            setFormData(prev => ({ ...prev, isPrestamo: false, gastoCompartido: 'No', deudor: '', fechaDevolucion: '' }));
                                        }
                                        setShowOtros(!showOtros);
                                    }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', userSelect: 'none', touchAction: 'manipulation', height: '42px' }}>
                                        {t('opt_others')}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {formData.gastoCompartido === 'Yes' && (
                        <div className="input-group pop-in" style={{ marginTop: '16px' }}>
                            <label htmlFor="mySpend" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_my_spend')}</label>
                            <input type="text" id="mySpend" name="mySpend" placeholder={t('my_spend_placeholder')} value={mySpend} onChange={(e) => setMySpend(formatCurrencyInput(e.target.value, mySpend))} required inputMode="decimal" pattern="[0-9,\.]*" style={{ width: '100%', padding: '10px 14px', height: '48px', background: 'var(--input-bg)', border: '1px solid var(--border-light)', borderRadius: '16px', color: 'var(--text-primary)' }} />
                        </div>
                    )}

                    {formData.isSubscription && (
                        <div className="input-group slide-down frequency-selector-group">
                            <label style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_frequency') || 'Frecuencia de cobro'}</label>
                            <div className="segmented-control" style={{ marginBottom: 0 }}>
                                <button
                                    type="button"
                                    className={`segment-btn ${formData.subscriptionFrequency === 'monthly' ? 'active' : ''}`}
                                    onClick={() => setFormData(prev => ({ ...prev, subscriptionFrequency: 'monthly' }))}
                                >
                                    {t('freq_monthly') || 'Mensual'}
                                </button>
                                <button
                                    type="button"
                                    className={`segment-btn ${formData.subscriptionFrequency === 'annual' ? 'active' : ''}`}
                                    onClick={() => setFormData(prev => ({ ...prev, subscriptionFrequency: 'annual' }))}
                                >
                                    {t('freq_annual') || 'Anual'}
                                </button>
                            </div>
                        </div>
                    )}

                    {formData.isSubscription && (
                        <div className="input-group pop-in" style={{ marginTop: '16px' }}>
                            <label htmlFor="subscriptionExpiry" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('subscriptionExpiry')}</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input type="date" id="subscriptionExpiry" name="subscriptionExpiry" value={formData.subscriptionExpiry} onChange={handleChange} min={new Date().toISOString().split('T')[0]} style={{ flex: 1, padding: '10px 14px', height: '48px', background: 'var(--input-bg)', border: '1px solid var(--border-light)', borderRadius: '16px', color: 'var(--text-primary)' }} />
                                {formData.subscriptionExpiry && (
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, subscriptionExpiry: '' }))}
                                        className="btn-secondary"
                                        style={{ height: '48px', padding: '0 16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', flexShrink: 0, border: '1px solid var(--border-light)', background: 'var(--input-bg)' }}
                                    >
                                        <X size={14} /> {t('clear_date') || 'Limpiar Fecha'}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {formData.isPrestamo && (
                        <div className="input-group pop-in slide-down" style={{ marginTop: '16px' }}>
                            <label htmlFor="deudor" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_who_loaned') || '¿A quién le prestaste?'}</label>
                            <input type="text" id="deudor" name="deudor" placeholder={t('loan_note_placeholder') || "Ej: Juan"} value={formData.deudor} onChange={handleChange} required={formData.isPrestamo} style={{ width: '100%', padding: '10px 14px', marginBottom: '12px', background: 'var(--input-bg)', border: '1px solid var(--border-light)', borderRadius: '16px', color: 'var(--text-primary)' }} />

                            <label htmlFor="fechaDevolucion" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>{t('label_return_date_optional') || 'Fecha de devolución (Opcional)'}</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input type="date" id="fechaDevolucion" name="fechaDevolucion" min={new Date().toISOString().split('T')[0]} value={formData.fechaDevolucion} onChange={handleChange} style={{ flex: 1, padding: '10px 14px', height: '48px', background: 'var(--input-bg)', border: '1px solid var(--border-light)', borderRadius: '16px', color: 'var(--text-primary)' }} />
                                {formData.fechaDevolucion && (
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, fechaDevolucion: '' }))}
                                        className="btn-secondary"
                                        style={{ height: '48px', padding: '0 16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', flexShrink: 0, border: '1px solid var(--border-light)', background: 'var(--input-bg)' }}
                                    >
                                        <X size={14} /> {t('clear_date') || 'Limpiar Fecha'}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                {/* Invisible anchor for auto-scrolling to newly revealed fields */}
                <div ref={formBottomRef} style={{ height: '1px' }} />
            </div>

            <div className="add-expense-btn-wrapper" style={{ display: 'flex', gap: '12px' }}>
                {onCancel && (
                    <button type="button" onClick={onCancel} className="submit-btn add-expense-btn" style={{ background: 'var(--input-bg)', color: 'var(--text-primary)', fontWeight: 600, border: '1px solid var(--border-light)', transition: 'all 0.2s', flex: 1 }}>
                        {t('cancel') || 'Cancelar'}
                    </button>
                )}
                <button type="submit" className="submit-btn add-expense-btn" disabled={loading || !formData.montoTotal} style={{ background: (loading || !formData.montoTotal) ? 'rgba(139, 92, 246, 0.4)' : 'var(--primary-violet)', color: 'white', fontWeight: 600, border: 'none', transition: 'all 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 2 }}>
                    {loading ? (t('submitting') || 'Guardando...') : (initialData ? (t('save_changes') || 'Guardar') : (
                        formData.isPrestamo ? (t('add_loan') || 'Agregar Préstamo') :
                            formData.gastoCompartido === 'Yes' ? (
                                formData.isSubscription ? (t('add_expense_shared_subscription') || 'Agregar Gasto Compartido Suscripto') :
                                    parseInt(formData.cuotas || '1', 10) > 1 ? (t('add_expense_shared_installments') || 'Agregar Gasto Compartido en Cuotas') :
                                        (t('add_expense_shared') || 'Agregar Gasto Compartido')
                            ) :
                                formData.isSubscription ? (t('add_subscription') || 'Agregar Suscripción') :
                                    parseInt(formData.cuotas || '1', 10) > 1 ? (t('add_expense_installments') || 'Agregar Gasto en Cuotas') :
                                        (t('add_expense') || 'Agregar Gasto')
                    ))}
                </button>
            </div>
        </form >
    );
}
