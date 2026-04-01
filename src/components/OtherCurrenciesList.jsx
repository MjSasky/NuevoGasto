import React, { useState } from 'react';
import { Plus } from 'lucide-react';

const OtherCurrenciesList = ({ others, formatAmt, formatCurrencyWithSymbol, t }) => {
    const [isHoveringExtra, setIsHoveringExtra] = useState(false);

    if (!others || others.length === 0) {
        return (
            <div style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>-</div>
        );
    }

    const oCount = others.length;

    // 1 Currency -> Handled natively by parent MetricCard badge & value props
    if (oCount === 1) {
        return null;
    }

    // 2-3 Currencies -> Traditional vertical list
    if (oCount <= 3) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                {others.map(o => (
                    <div key={o.currency} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className={`currency-pill cur-${o.currency.toLowerCase()}`} style={{ fontSize: '12px', padding: '3px 8px' }}>{o.currency}</span>
                        <span style={{ fontWeight: 600, fontSize: '18px', color: 'var(--text-primary)' }}>{formatCurrencyWithSymbol(formatAmt(o.amount), o.currency)}</span>
                    </div>
                ))}
            </div>
        );
    }

    // 3+ Currencies -> List of 2, plus a subtle +N text pill. Hovering anywhere unwraps ALL currencies.
    const visibleOthers = others.slice(0, 2);
    const hiddenCount = oCount - 2;

    return (
        <div
            style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px', position: 'relative', cursor: 'pointer', userSelect: 'none', WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
            onMouseEnter={() => setIsHoveringExtra(true)}
            onMouseLeave={() => setIsHoveringExtra(false)}
            onPointerDown={() => setIsHoveringExtra(!isHoveringExtra)}
        >
            {visibleOthers.map(o => (
                <div key={o.currency} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={`currency-pill cur-${o.currency.toLowerCase()}`} style={{ fontSize: '12px', padding: '3px 8px' }}>{o.currency}</span>
                    <span style={{ fontWeight: 600, fontSize: '18px', color: 'var(--text-primary)' }}>{formatCurrencyWithSymbol(formatAmt(o.amount), o.currency)}</span>
                </div>
            ))}

            {/* +N subtle indicator */}
            <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '2px' }}>
                <span style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    fontWeight: 600,
                    background: 'rgba(255, 255, 255, 0.05)',
                    padding: '4px 10px',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    border: '1px solid rgba(255,255,255,0.05)',
                    transition: 'all 0.2s',
                    ...(isHoveringExtra ? { background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.15)' } : {})
                }}>
                    <Plus size={12} style={{ marginRight: '4px' }} /> {hiddenCount} {t('more') || 'más'}
                </span>
            </div>

            {/* Hidden Popover displaying ALL currencies */}
            {isHoveringExtra && (
                <div style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '12px',
                    background: 'rgba(20, 20, 25, 0.95)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    padding: '16px',
                    borderRadius: '16px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    boxShadow: '0 12px 40px rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    minWidth: '180px',
                    zIndex: 99999,
                    cursor: 'default'
                }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <strong style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px', paddingBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Otras Monedas
                    </strong>
                    {others.map(o => (
                        <div key={o.currency} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                            <span className={`currency-pill cur-${o.currency.toLowerCase()}`} style={{ fontSize: '11px', padding: '3px 8px' }}>{o.currency}</span>
                            <span style={{ fontWeight: 600, fontSize: '15px' }}>{formatCurrencyWithSymbol(formatAmt(o.amount), o.currency)}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default OtherCurrenciesList;
