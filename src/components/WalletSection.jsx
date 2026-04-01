import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import WalletExpenseCard from './WalletExpenseCard';

export default function WalletSection({ wallets, walletExpenses, userId, onEdit, onDelete }) {
  const { t, language } = useLanguage();
  const [expandedWallets, setExpandedWallets] = useState({});
  const [expandedMonths, setExpandedMonths] = useState({});
  const [showAllMonths, setShowAllMonths] = useState({});

  const currentMonthStr = new Date().toISOString().substring(0, 7);

  if (!wallets || wallets.length === 0) return null;

  const toggleWallet = (id) => {
    setExpandedWallets(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleShowAllMonths = (id) => {
    setShowAllMonths(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleMonth = (walletId, monthStr) => {
    const key = `${walletId}-${monthStr}`;
    setExpandedMonths(prev => {
      const isExpanded = prev[key] !== undefined ? prev[key] : monthStr === currentMonthStr;
      return { ...prev, [key]: !isExpanded };
    });
  };

  const groupByMonth = (expenses) => {
    const groups = {};
    expenses.forEach(exp => {
      const monthStr = exp.date.substring(0, 7); // YYYY-MM
      if (!groups[monthStr]) groups[monthStr] = [];
      groups[monthStr].push(exp);
    });
    return groups;
  };

  const activeWallets = wallets.filter(w => walletExpenses.some(e => e.walletId === w.id));
  if (activeWallets.length === 0) return null;

  return (
    <div className="wallet-sections-container">
      {activeWallets.map(wallet => {
        const expenses = walletExpenses.filter(e => e.walletId === wallet.id);
        
        const subscriptions = expenses.filter(e => e.isSubscription);
        const regularExpenses = expenses.filter(e => !e.isSubscription);
        const byMonth = groupByMonth(regularExpenses);
        
        const isExpanded = expandedWallets[wallet.id];

        // Format total logic manually (walletExpenses don't require tracking of complex shared/loan calculations inside wallets, but good practice to sum)
        const walletTotal = expenses.length;

        return (
          <div key={wallet.id} className="glass-panel" style={{ marginBottom: '4px', borderRadius: '16px', overflow: 'hidden' }}>
            <div
              onClick={() => toggleWallet(wallet.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                cursor: 'pointer',
                background: isExpanded ? 'rgba(255, 255, 255, 0.03)' : 'transparent',
                transition: 'background 0.2s ease',
                userSelect: 'none'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: wallet.color || '#a78bfa' }}></div>
                <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {wallet.name}
                  <span style={{
                    background: `${wallet.color || '#a78bfa'}26`,
                    color: wallet.color || '#a78bfa',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    fontSize: '0.75rem',
                    fontWeight: 800
                  }}>
                    {walletTotal} {t('transactions')}
                  </span>
                </div>
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>
                {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </div>
            </div>

            {isExpanded && (
              <div style={{ borderTop: '1px solid var(--border-light)', background: 'rgba(0,0,0,0.1)' }}>
                {/* SUSCRIPCIONES — siempre arriba, fijas, sin agrupar por mes */}
                {subscriptions.length > 0 && (
                  <div className="wallet-subscriptions-group" style={{ marginBottom: '16px' }}>
                    <div className="wallet-group-label" style={{ padding: '12px 20px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'capitalize', letterSpacing: '0.5px' }}>
                      {t('wallet_subscriptions')}
                    </div>
                    <div style={{ padding: '0 8px' }}>
                      {subscriptions.map(sub => (
                        <WalletExpenseCard
                          key={sub.id}
                          expense={sub}
                          userId={userId}
                          onDelete={onDelete}
                          onEdit={onEdit}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* GASTOS REGULARES — agrupados por mes */}
                {Object.entries(byMonth)
                  .sort(([a], [b]) => b.localeCompare(a))
                  .slice(0, showAllMonths[wallet.id] ? undefined : 2)
                  .map(([month, monthExpenses]) => {
                    const dateObj = new Date(month + '-01T12:00:00');
                    let monthName = dateObj.toLocaleString(language === 'en' ? 'en-US' : 'es-AR', { month: 'long', year: 'numeric' });
                    // Capitalize
                    monthName = monthName.charAt(0).toUpperCase() + monthName.slice(1);
                    const monthKey = `${wallet.id}-${month}`;
                    const isMonthExpanded = expandedMonths[monthKey] !== undefined ? expandedMonths[monthKey] : month === currentMonthStr;

                    return (
                      <div key={month} style={{ marginBottom: isMonthExpanded ? '16px' : '0' }}>
                        <div 
                          onClick={() => toggleMonth(wallet.id, month)}
                          style={{ 
                            padding: isMonthExpanded ? '12px 20px' : '8px 20px', 
                            fontSize: isMonthExpanded ? '0.9rem' : '0.8rem', 
                            fontWeight: 600, 
                            color: isMonthExpanded ? 'var(--text-primary)' : 'var(--text-secondary)', 
                            textTransform: 'capitalize', 
                            letterSpacing: '0.5px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            userSelect: 'none',
                            background: isMonthExpanded ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                            borderBottom: '1px solid var(--border-light)'
                          }}>
                          <span>{monthName}</span>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {isMonthExpanded ? <ChevronUp size={18} /> : <ChevronDown size={14} />}
                          </span>
                        </div>
                        {isMonthExpanded && (
                          <div className="pop-in" style={{ padding: '8px 8px 0 8px' }}>
                            {monthExpenses
                              .sort((a, b) => {
                                  const dateCmp = b.date.localeCompare(a.date);
                                  if (dateCmp !== 0) return dateCmp;
                                  const timeA = a.createdAt?.seconds || 0;
                                  const timeB = b.createdAt?.seconds || 0;
                                  return timeB - timeA;
                              })
                              .map(expense => (
                                <WalletExpenseCard
                                  key={expense.id}
                                  expense={expense}
                                  userId={userId}
                                  onDelete={onDelete}
                                  onEdit={onEdit}
                                />
                              ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                {/* Show More Button */}
                {Object.keys(byMonth).length > 2 && (
                  <div 
                    onClick={() => toggleShowAllMonths(wallet.id)}
                    style={{
                      padding: '12px',
                      textAlign: 'center',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: 'var(--primary-violet)',
                      cursor: 'pointer',
                      borderTop: '1px solid var(--border-light)',
                      background: 'rgba(139, 92, 246, 0.05)',
                      userSelect: 'none'
                    }}
                  >
                    {!showAllMonths[wallet.id] 
                      ? `${language === 'es-AR' ? 'Ver más meses' : 'Show more months'} (${Object.keys(byMonth).length - 2})` 
                      : (language === 'es-AR' ? 'Ver menos' : 'Show less')}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
