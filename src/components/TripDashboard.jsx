import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { useLanguage } from '../contexts/LanguageContext';
import { useCategories } from '../hooks/useCategories';
import { useCategoryDictionary } from '../hooks/useCategoryDictionary';
import { useIsMobile } from '../hooks/useIsMobile';
import { formatCurrencyWithSymbol } from '../utils/currencies';
import { ChevronLeft, ChevronDown, ChevronUp, DollarSign, Activity, ListOrdered } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e', '#84cc16'];

import OtherCurrenciesList from './OtherCurrenciesList';

const MetricCard = ({ title, value, subtext, trend, icon, badge, extraContent }) => (
    <div className="metric-card glass-panel">
        <div className="metric-header" style={{ marginBottom: badge ? '8px' : '12px' }}>
            <h3 className="metric-title">{title}</h3>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {badge && <span className={`currency-pill cur-${badge.toLowerCase()}`}>{badge}</span>}
                <div className="metric-icon">{React.createElement(icon, { size: 18, color: "var(--primary-violet)" })}</div>
            </div>
        </div>

        {value !== undefined && (
            <div className="metric-value">
                {value}
            </div>
        )}

        {extraContent}

        {subtext && (
            <div className={`metric-subtext ${trend === 'up' ? 'trend-up' : trend === 'down' ? 'trend-down' : ''}`}>
                <span className="trend-icon">
                    {trend === 'up' && '↑'}
                    {trend === 'down' && '↓'}
                </span>
                {subtext}
            </div>
        )}
    </div>
);

const CustomPieTooltip = ({ active, payload, language, currency }) => {
    if (active && payload && payload.length) {
        const data = payload[0].payload;
        return (
            <div className="glass-panel" style={{ padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', minWidth: '160px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {data.icon && <span style={{ fontSize: '1.2em' }}>{data.icon}</span>}
                    <span>{data.name.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*/u, '')}</span>
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginBottom: '4px' }}>
                    {formatCurrencyWithSymbol(data.value.toLocaleString(language || 'es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), currency)}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                    {data.percentage}% del total
                </div>
            </div>
        );
    }
    return null;
};

const TripDashboard = ({ userId, trip, onBack }) => {
    const { t, language, formatDate } = useLanguage();
    const isMobile = useIsMobile();
    const { categories } = useCategories(userId);
    const { categoryDictionary } = useCategoryDictionary(userId);

    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedPieCurrency, setSelectedPieCurrency] = useState('');
    const [expandedCategories, setExpandedCategories] = useState({});

    // Fetch filtered expenses
    useEffect(() => {
        if (!userId || !trip) return;

        const q = query(
            collection(db, 'users', userId, 'expenses'),
            where('date', '>=', trip.desde),
            where('date', '<=', trip.hasta),
            orderBy('date', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const exps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setExpenses(exps);
            setLoading(false);
        }, (error) => {
            console.error(error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [userId, trip]);

    // Data Processing
    // Multi-currency breakdown
    const currentCurAggs = useMemo(() => {
        const aggs = {};
        expenses.forEach(exp => {
            const cur = exp.moneda || 'ARS';
            if (!aggs[cur]) aggs[cur] = { amount: 0, count: 0 };
            aggs[cur].amount += (exp.montoTotal || 0);
            aggs[cur].count += 1;
        });

        const sorted = Object.entries(aggs).sort((a, b) => b[1].count - a[1].count);
        if (sorted.length === 0) return { primary: null, others: [] };

        return {
            primary: { currency: sorted[0][0], amount: sorted[0][1].amount, count: sorted[0][1].count },
            others: sorted.slice(1).map(s => ({ currency: s[0], amount: s[1].amount, count: s[1].count }))
        };
    }, [expenses]);

    const activeCurrencies = Object.keys(currentCurAggs.primary ?
        { [currentCurAggs.primary.currency]: true, ...currentCurAggs.others.reduce((acc, o) => ({ ...acc, [o.currency]: true }), {}) } : {}
    );

    useEffect(() => {
        if (activeCurrencies.length > 0 && !selectedPieCurrency) {
            setSelectedPieCurrency(activeCurrencies[0]);
        }
    }, [activeCurrencies, selectedPieCurrency]);

    const toggleCategory = (cat) => {
        setExpandedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
    };

    const categoriesMap = useMemo(() => {
        return expenses.reduce((acc, exp) => {
            const catName = exp.categoria || t('uncategorized');
            if (!acc[catName]) {
                const matchedDbCat = categories.find(c => c.name === catName);
                acc[catName] = {
                    name: catName,
                    total: 0,
                    items: [],
                    icon: matchedDbCat?.icon || categoryDictionary[catName] || null,
                    currencies: {}
                };
            }
            acc[catName].total += (exp.montoTotal || 0);
            acc[catName].items.push(exp);

            const cur = exp.moneda || 'ARS';
            if (!acc[catName].currencies[cur]) {
                acc[catName].currencies[cur] = { amount: 0, count: 0 };
            }
            acc[catName].currencies[cur].amount += (exp.montoTotal || 0);
            acc[catName].currencies[cur].count += 1;

            return acc;
        }, {});
    }, [expenses, categories, categoryDictionary, t]);

    const groupedCategories = Object.values(categoriesMap).sort((a, b) => b.total - a.total);

    const pieData = useMemo(() => {
        if (!selectedPieCurrency) return [];
        const data = groupedCategories.map(g => {
            const iconMatch = g.name.match(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u);
            const icon = g.icon || (iconMatch ? iconMatch[0] : null);
            const currencyData = g.currencies[selectedPieCurrency];
            const localVal = currencyData ? currencyData.amount : 0;
            return {
                name: g.name,
                value: localVal,
                icon: icon
            };
        }).filter(d => d.value > 0).sort((a, b) => b.value - a.value);

        const currencyTotalSum = data.reduce((sum, item) => sum + item.value, 0);

        const trimmed = data.slice(0, 6).map(item => ({
            ...item,
            percentage: currencyTotalSum > 0 ? ((item.value / currencyTotalSum) * 100).toFixed(1) : 0
        }));

        const otherPieTotal = data.slice(6).reduce((sum, item) => sum + item.value, 0);
        if (otherPieTotal > 0) {
            trimmed.push({
                name: t('other'),
                value: otherPieTotal,
                icon: '📦',
                percentage: currencyTotalSum > 0 ? ((otherPieTotal / currencyTotalSum) * 100).toFixed(1) : 0
            });
        }
        return trimmed;
    }, [groupedCategories, selectedPieCurrency, t]);

    const formatAmt = (val) => {
        return (val || 0).toLocaleString(language || 'es-AR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        });
    };

    const formatDateRange = (dStr) => {
        const [y, m, d] = dStr.split('-');
        return `${d}/${m}/${y.substring(2)}`;
    };

    const getTwemojiUrl = (emoji) => {
        if (!emoji) emoji = '✈️';
        const code = Array.from(emoji).map(char => char.codePointAt(0).toString(16)).join('-');
        const cleanCode = code.includes('200d') ? code : code.replace(/-fe0f/g, '');
        return `https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/${cleanCode}.svg`;
    };

    const getStatus = (startStr, endStr) => {
        const [sY, sM, sD] = startStr.split('-');
        const [eY, eM, eD] = endStr.split('-');
        const start = new Date(sY, sM - 1, sD);
        const end = new Date(eY, eM - 1, eD);
        end.setHours(23, 59, 59, 999);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (today > end) return 'past';
        if (today < start) return 'future';
        return 'ongoing';
    };

    const calcDays = (start, end) => {
        const diff = new Date(end).getTime() - new Date(start).getTime();
        return Math.max(1, Math.ceil(diff / (1000 * 3600 * 24)) + 1);
    };

    const getCountdown = (startStr) => {
        const [sY, sM, sD] = startStr.split('-');
        const start = new Date(sY, sM - 1, sD);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diff = start.getTime() - today.getTime();
        return Math.floor(diff / (1000 * 3600 * 24));
    };

    const tripStatus = getStatus(trip.desde, trip.hasta);
    const daysUntil = tripStatus === 'future' ? getCountdown(trip.desde) : 0;

    return (
        <div style={{ paddingBottom: '120px' }}>
            {/* TRIP HEADER */}
            <div className="trip-dashboard-header">
                <button onPointerDown={onBack} className="trip-back-btn">
                    <ChevronLeft size={24} />
                </button>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 1, gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img
                            src={getTwemojiUrl(trip.emoji)}
                            alt={trip.emoji || 'trip flag'}
                            style={{ width: '28px', height: '28px', objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}
                            draggable="false"
                        />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'white', lineHeight: '1.2' }}>{trip.nombre}</span>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                                {formatDateRange(trip.desde)} <span style={{ color: 'var(--text-tertiary)' }}>→</span> {formatDateRange(trip.hasta)}
                            </span>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <span className={`trip-status-badge status-${tripStatus}`} style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
                            {t(`trips_status_${tripStatus}`)}
                        </span>
                        <span className="trip-card-duration-badge" style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
                            {calcDays(trip.desde, trip.hasta)} {t('trips_days')}
                        </span>
                    </div>
                </div>
            </div>

            <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '16px 16px 0 16px' }}>
                {/* MULTI-CURRENCY TOTALS */}
                {loading ? (
                    <div style={{ padding: '20px 0' }}>{t('loading')}</div>
                ) : !currentCurAggs.primary ? (
                    tripStatus === 'future' ? (
                        <div className="glass-panel pop-in" style={{ padding: '40px 16px', borderRadius: '20px', marginBottom: '16px', textAlign: 'center', background: 'var(--background-card)', border: '1px solid rgba(245, 158, 11, 0.3)', boxShadow: '0 8px 32px rgba(245, 158, 11, 0.1)' }}>
                            <div style={{ fontSize: '4rem', marginBottom: '16px', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.2))' }}>
                                <img
                                    src={getTwemojiUrl(trip.emoji)}
                                    alt="trip emoji"
                                    style={{ width: '64px', height: '64px', objectFit: 'contain' }}
                                    draggable="false"
                                />
                            </div>
                            <h3 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '12px', letterSpacing: '-0.02em' }}>{t('trips_upcoming_title')}</h3>
                            <div style={{ display: 'inline-block', background: 'rgba(245, 158, 11, 0.15)', padding: '8px 20px', borderRadius: '100px', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                                <span style={{ fontSize: '1.2rem', color: '#f59e0b', fontWeight: 700, margin: 0 }}>
                                    {daysUntil === 1
                                        ? `${t('trips_upcoming_days_prefix_singular')} ${daysUntil} ${t('trips_upcoming_days_suffix_singular')} ${trip.nombre}`
                                        : `${t('trips_upcoming_days_prefix')} ${daysUntil} ${t('trips_upcoming_days_suffix')} ${trip.nombre}`
                                    }
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="glass-panel" style={{ padding: '24px 16px', borderRadius: '16px', marginBottom: '16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            <h3 className="panel-title" style={{ border: 'none', marginBottom: '8px', textAlign: 'center' }}>Gasto Total del Viaje</h3>
                            {t('trips_no_expenses')}
                        </div>
                    )
                ) : (
                    <div className="metric-grid">
                        <MetricCard
                            title={t('totalSpent')}
                            value={formatCurrencyWithSymbol(formatAmt(currentCurAggs.primary.amount), currentCurAggs.primary.currency)}
                            icon={DollarSign}
                            badge={currentCurAggs.primary.currency}
                        />
                        <MetricCard
                            title={t('otherCurrencies')}
                            icon={DollarSign}
                            badge={currentCurAggs.others.length === 1 ? currentCurAggs.others[0].currency : null}
                            value={currentCurAggs.others.length === 1 ? formatCurrencyWithSymbol(formatAmt(currentCurAggs.others[0].amount), currentCurAggs.others[0].currency) : undefined}
                            extraContent={
                                currentCurAggs.others.length !== 1 ? (
                                    <OtherCurrenciesList
                                        others={currentCurAggs.others}
                                        formatAmt={formatAmt}
                                        formatCurrencyWithSymbol={formatCurrencyWithSymbol}
                                        t={t}
                                    />
                                ) : null
                            }
                        />
                        {!isMobile && (
                            <>
                                <MetricCard
                                    title={t('dailyAvg')}
                                    value={formatCurrencyWithSymbol(Math.round(currentCurAggs.primary.amount / calcDays(trip.desde, trip.hasta)).toLocaleString(language || 'es-AR'), currentCurAggs.primary.currency)}
                                    subtext={`${calcDays(trip.desde, trip.hasta)} ${t('trips_days')}`}
                                    icon={Activity}
                                    badge={currentCurAggs.primary.currency}
                                />
                                <MetricCard
                                    title={t('transactions')}
                                    value={expenses.length}
                                    icon={ListOrdered}
                                />
                            </>
                        )}
                    </div>
                )}

                {/* TRIP DASHBOARD GRID */}
                {!loading && activeCurrencies.length > 0 && (
                    <div className={isMobile ? "mobile-layout" : "dashboard-grid"}>
                        <div className={isMobile ? "" : "pane-left"}>
                            {/* EXPENSES LIST */}
                            <div className="glass-panel" style={{ padding: isMobile ? '12px' : '16px', borderRadius: '16px' }}>
                                <h2 className="panel-title">{t('categorizedExpenses')}</h2>
                                <div className="categories-list" style={{ marginTop: '16px' }}>
                                    {groupedCategories.map(cat => (
                                        <div key={cat.name} className="category-group">
                                            <div className="category-header" onPointerDown={() => toggleCategory(cat.name)}>
                                                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    {expandedCategories[cat.name] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                    {cat.icon ? (
                                                        <span style={{ fontSize: '1.4em', lineHeight: 1 }}>{cat.icon}</span>
                                                    ) : cat.name.match(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u) ? (
                                                        <span style={{ fontSize: '1.4em', lineHeight: 1 }}>{cat.name.match(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u)[0]}</span>
                                                    ) : null}
                                                    <span>{cat.name.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*/u, '')}</span>
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                                    {Object.entries(cat.currencies)
                                                        .sort((a, b) => b[1].count - a[1].count)
                                                        .slice(0, 2)
                                                        .map(([cur, data]) => (
                                                            <div key={cur} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <span className={`currency-pill cur-${cur.toLowerCase()}`}>
                                                                    {cur}
                                                                </span>
                                                                <span style={{ fontWeight: 600, whiteSpace: 'nowrap', fontSize: 'clamp(12px, 3.5vw, 15px)' }}>{formatCurrencyWithSymbol(formatAmt(data.amount), cur)}</span>
                                                            </div>
                                                        ))}
                                                </div>
                                            </div>
                                            {expandedCategories[cat.name] && (
                                                <div className="category-items">
                                                    {cat.items.map(exp => (
                                                        <div key={exp.id} className="expense-item"
                                                            style={{
                                                                display: 'grid', gridTemplateColumns: isMobile ? '45px 1fr 115px' : '36px 1fr 100px 130px',
                                                                gap: isMobile ? '8px 12px' : '8px', padding: isMobile ? '8px 12px' : '8px 16px', marginLeft: isMobile ? '0' : '16px', alignItems: 'center', borderBottom: '1px dashed rgba(255,255,255,0.05)'
                                                            }}>
                                                            <div className="expense-date" style={{ color: 'var(--text-secondary)', fontSize: '11px', opacity: 0.7 }}>
                                                                {formatDate(new Date(exp.date + 'T12:00:00'), { day: '2-digit', month: '2-digit' })}
                                                            </div>
                                                            <div className="expense-note" style={{ flex: 1, fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                {exp.nota && (
                                                                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: isMobile ? '120px' : '200px' }}>
                                                                        {exp.nota}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {!isMobile && <div className="expense-type" style={{ color: 'var(--text-secondary)', fontSize: '13px', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: '12px', textAlign: 'center' }}>{exp.tipoPago}</div>}
                                                            <div className="expense-amount" style={{ fontWeight: 600, color: '#ef4444', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                                                <span className={`currency-pill cur-${(exp.moneda || 'ARS').toLowerCase()}`}>{exp.moneda || 'ARS'}</span>
                                                                <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatCurrencyWithSymbol(formatAmt(exp.montoTotal), exp.moneda || 'ARS')}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className={isMobile ? "" : "pane-right"}>
                            {/* PIE CHART */}
                            {activeCurrencies.length > 0 && (
                                <div className="glass-panel chart-card" style={{ padding: '24px', marginTop: isMobile ? '16px' : '0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                        <h3 className="panel-title" style={{ border: 'none', marginBottom: 0 }}>{t('distribution')}</h3>
                                        <select
                                            value={selectedPieCurrency}
                                            onChange={(e) => setSelectedPieCurrency(e.target.value)}
                                            style={{
                                                background: 'rgba(0,0,0,0.3)',
                                                border: '1px solid rgba(255,255,255,0.1)',
                                                borderRadius: '8px',
                                                color: 'var(--text-primary)',
                                                padding: '4px 32px 4px 12px',
                                                fontSize: '13px',
                                                fontWeight: 500,
                                                outline: 'none',
                                                cursor: 'pointer',
                                                width: 'auto',
                                                appearance: 'none',
                                                backgroundImage: `url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23FFFFFF%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")`,
                                                backgroundRepeat: 'no-repeat',
                                                backgroundPosition: 'right 10px top 50%',
                                                backgroundSize: '0.65rem auto'
                                            }}
                                        >
                                            {activeCurrencies.map(cur => (
                                                <option key={cur} value={cur}>{cur}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="chart-wrapper">
                                        {pieData.length > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" stroke="none">
                                                        {pieData.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                        ))}
                                                    </Pie>
                                                    <RechartsTooltip content={<CustomPieTooltip language={language} currency={selectedPieCurrency} />} cursor={{ fill: 'transparent' }} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)' }}>
                                                {t('noExpenses')} en {selectedPieCurrency}
                                            </div>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                                        {pieData.map((entry, index) => (
                                            <div key={entry.name} style={{ display: 'flex', alignItems: 'center', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                                <div style={{ width: '10px', height: '10px', backgroundColor: COLORS[index % COLORS.length], borderRadius: '50%', marginRight: '6px' }}></div>
                                                {entry.name.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*/u, '')}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TripDashboard;
