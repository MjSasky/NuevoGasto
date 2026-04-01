import React, { useState } from 'react';
import { Edit2, Trash2, ChevronDown } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCategories } from '../hooks/useCategories';
import { useCategoryDictionary } from '../hooks/useCategoryDictionary';
import { useIsMobile } from '../hooks/useIsMobile';
import { formatCurrencyWithSymbol } from '../utils/currencies';

export default function WalletExpenseCard({ expense, userId, onDelete, onEdit }) {
    const { t, language } = useLanguage();
    const { categories } = useCategories(userId);
    const { categoryDictionary } = useCategoryDictionary(userId);
    const isMobile = useIsMobile();
    const [isExpanded, setIsExpanded] = useState(false);
    const [installmentsOpen, setInstallmentsOpen] = useState(false);

    const formatAmt = (val) => {
        const num = val || 0;
        return num.toLocaleString('es-AR', {
            minimumFractionDigits: (isMobile && num % 1 === 0) ? 0 : 2,
            maximumFractionDigits: 2
        });
    };

    const categoryIcon = categories.find(c => c.name === expense.categoria)?.icon || categoryDictionary[expense.categoria] || '📁';
    
    // Complex Wallet logic for Subscriptions and Installments
    const cuotas = expense.cuotas || 1;
    let monthsActive = 0;
    let nextRenewal = new Date();
    let installmentDates = [];

    if (expense.isSubscription) {
        const startDate = new Date(expense.date);
        const now = new Date();
        monthsActive = (now.getFullYear() - startDate.getFullYear()) * 12 + (now.getMonth() - startDate.getMonth());
        nextRenewal = new Date(startDate);
        while (nextRenewal <= now) {
            expense.subscriptionFrequency === 'annual' 
                ? nextRenewal.setFullYear(nextRenewal.getFullYear() + 1)
                : nextRenewal.setMonth(nextRenewal.getMonth() + 1);
        }
    } else if (cuotas > 1) {
        installmentDates = Array.from({ length: cuotas }, (_, i) => {
            const d = new Date(expense.date);
            d.setMonth(d.getMonth() + i);
            return d;
        });
    }

    const formatDate = (date) => {
        return date.toLocaleDateString(language === 'en' ? 'en-US' : 'es-AR', {
            day: '2-digit', month: 'short', year: 'numeric'
        });
    };
    
    return (
        <div>
            <div 
                className="expense-item"
                onClick={() => setIsExpanded(!isExpanded)}
                style={{
                    display: 'grid', 
                    gridTemplateColumns: isMobile ? '45px 1fr 115px' : '140px 1fr 100px 130px',
                    gap: isMobile ? '8px 12px' : '16px', 
                    padding: '12px 16px', 
                    borderBottom: isExpanded ? 'none' : '1px solid var(--border-light)', 
                    alignItems: 'center', 
                    cursor: 'pointer',
                    background: isExpanded ? 'rgba(255, 255, 255, 0.04)' : 'transparent',
                    transition: 'background 0.2s'
                }}
            >
                <div className="expense-date" style={{ color: 'var(--text-secondary)', fontSize: isMobile ? '18px' : '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: isMobile ? 'center' : 'left' }}>
                    {isMobile ? categoryIcon : (expense.categoria || t('uncategorized'))}
                </div>
                
                <div className="expense-note" style={{ flex: 1, fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, overflow: 'hidden' }} title={expense.nota || ''}>
                    {!isExpanded && (
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1, maxWidth: isMobile ? '120px' : '200px', paddingLeft: isMobile ? '0' : '4px', color: isMobile ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                            {expense.nota || ''}
                        </span>
                    )}
                </div>
                
                {!isMobile && <div className="expense-type" style={{ color: 'var(--text-secondary)', fontSize: '13px', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: '12px', textAlign: 'center' }}>{expense.tipoPago}</div>}
                
                <div className="expense-amount" style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span className={`currency-pill cur-${(expense.moneda || 'ARS').toLowerCase()}`}>{expense.moneda || 'ARS'}</span>
                    <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {formatCurrencyWithSymbol(formatAmt(Math.abs(expense.montoTotal)), expense.moneda || 'ARS', true)}
                    </span>
                </div>
            </div>

            {expense.isSubscription && (
                <div className="wallet-card-subscription-badge" style={{ padding: '8px 16px', background: 'rgba(139, 92, 246, 0.08)', borderBottom: '1px solid var(--border-light)', display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '12px', alignItems: 'center' }}>
                    <span className="badge-active" style={{ color: 'var(--primary-violet)', fontWeight: 600 }}>● {t('wallet_sub_active')}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{t('wallet_sub_since', { months: Math.max(0, monthsActive) }).replace('{months}', Math.max(0, monthsActive))}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>• {t('wallet_sub_renews')} {formatDate(nextRenewal)}</span>
                </div>
            )}

            {!expense.isSubscription && cuotas > 1 && (
                <div className="wallet-card-installments" style={{ borderBottom: '1px solid var(--border-light)', background: 'rgba(255, 255, 255, 0.02)' }}>
                    <div 
                        className="wallet-installments-header"
                        onPointerDown={() => setInstallmentsOpen(!installmentsOpen)}
                        style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)', userSelect: 'none' }}
                    >
                        <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{expense.cuotas} {t('label_installments') || 'cuotas'}</span>
                        <span style={{ flex: 1 }}>{formatCurrencyWithSymbol(formatAmt(Math.abs(expense.montoTotal / expense.cuotas)), expense.moneda || 'ARS', true)} {t('per_installment')}</span>
                        <ChevronDown size={14} style={{ transform: installmentsOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                    </div>
                    {installmentsOpen && (
                        <div className="wallet-installments-list" style={{ padding: '0 16px 12px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {installmentDates.map((date, i) => (
                            <div key={i} className="wallet-installment-row" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                <span>{t('label_installments') ? t('label_installments').replace('s', '') : 'Cuota'} {i + 1}/{expense.cuotas}</span>
                                <span>{formatDate(date)}</span>
                                <span style={{ fontWeight: 500 }}>{formatCurrencyWithSymbol(formatAmt(Math.abs(expense.montoTotal / expense.cuotas)), expense.moneda || 'ARS', true)}</span>
                            </div>
                        ))}
                        </div>
                    )}
                </div>
            )}

            {isExpanded && (
                <div style={{ padding: '0 12px 12px 12px', borderBottom: '1px solid var(--border-light)', background: 'rgba(255, 255, 255, 0.04)' }}>
                    {isMobile ? (
                        expense.nota && (
                            <div style={{ padding: '12px 4px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'normal', wordBreak: 'break-word', display: 'flex' }}>
                                <span style={{ flex: 1 }}>{expense.nota}</span>
                            </div>
                        )
                    ) : (
                        expense.nota && (
                            <div style={{ padding: '12px 12px 12px 124px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'normal', wordBreak: 'break-word', display: 'flex' }}>
                                <span style={{ flex: 1 }}>{expense.nota}</span>
                            </div>
                        )
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '8px' }}>
                            <div style={{ color: 'var(--text-tertiary, rgba(255,255,255,0.4))', fontSize: '13px', fontWeight: 500 }}>
                                {(() => {
                                    const expTime = expense.createdAt ? new Date(expense.createdAt.seconds * 1000) : null;
                                    return expTime ? expTime.toLocaleTimeString(language === 'en' ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
                                })()}
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button onClick={(e) => { e.stopPropagation(); onEdit(expense); }} className="btn-icon" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', padding: isMobile ? '8px' : '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-primary)', whiteSpace: 'nowrap', width: 'auto', height: 'auto', minHeight: '34px' }}>
                                <Edit2 size={isMobile ? 16 : 14} /> {!isMobile && t('edit')}
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); onDelete(expense); }} className="btn-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: isMobile ? '8px' : '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#ef4444', whiteSpace: 'nowrap', width: 'auto', height: 'auto', minHeight: '34px' }}>
                                <Trash2 size={isMobile ? 16 : 14} /> {!isMobile && t('delete_expense')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
