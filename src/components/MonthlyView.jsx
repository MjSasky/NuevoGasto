import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useExpenses } from '../hooks/useExpenses';
import { useSettings } from '../hooks/useSettings';
import { useCategories } from '../hooks/useCategories';
import { useCategoryDictionary } from '../hooks/useCategoryDictionary';
import { useIsMobile } from '../hooks/useIsMobile';
import { useLanguage } from '../contexts/LanguageContext';
import { getAccountingMonthRange, isDateInRange, formatMonthLabel } from '../utils/dateUtils';
import { getCurrencySymbol, formatCurrencyWithSymbol } from '../utils/currencies';
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, DollarSign, Activity, ListOrdered, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, BarChart, Bar, XAxis, CartesianGrid } from 'recharts';
import PeriodScroller from './PeriodScroller';
import Error403Page from './Error403Page';
import OtherCurrenciesList from './OtherCurrenciesList';
import { DashboardSkeleton } from './SkeletonLoader';

const MetricCard = ({ title, value, subtext, trend, icon, badge, extraContent, iconColor = "var(--primary-violet)" }) => (
    <div className="metric-card glass-panel">
        <div className="metric-header" style={{ marginBottom: badge ? '8px' : '12px' }}>
            <h3 className="metric-title">{title}</h3>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {badge && <span className={`currency-pill cur-${badge.toLowerCase()}`}>{badge}</span>}
                <div className="metric-icon">{React.createElement(icon, { size: 18, color: iconColor })}</div>
            </div>
        </div>
        {value !== undefined && <div className="metric-value">{value}</div>}
        {extraContent}
        {subtext && (
            <div className={`metric-subtext ${trend === 'up' ? 'trend-up' : trend === 'down' ? 'trend-down' : ''}`}>
                {trend === 'up' && <TrendingUp size={12} style={{ marginRight: 4, display: 'inline' }} />}
                {trend === 'down' && <TrendingDown size={12} style={{ marginRight: 4, display: 'inline' }} />}
                {subtext}
            </div>
        )}
    </div>
);

const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e', '#84cc16'];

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

const CustomTooltip = ({ active, payload, label, t, language, currency, formatDate, categoriesDict }) => {
    if (active && payload && payload.length) {
        let displayLabel = label;
        if (payload[0].payload.fullDateStr) {
            const d = new Date(`${payload[0].payload.fullDateStr}T12:00:00`);
            displayLabel = formatDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            // Capitalize first letter
            displayLabel = displayLabel.charAt(0).toUpperCase() + displayLabel.slice(1);
        }

        const totalAmount = payload[0].payload.total;

        return (
            <div className="glass-panel" style={{ padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', minWidth: '150px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}>
                <p style={{ margin: '0 0 8px 0', fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{displayLabel}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Total:</span>
                    <span style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#fff' }}>
                        {formatCurrencyWithSymbol(totalAmount.toLocaleString(language || 'es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), currency)}
                    </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {payload
                        .filter(item => item.value > 0)
                        .sort((a, b) => b.value - a.value)
                        .map(item => {
                            const sliceData = categoriesDict?.find(c => c.safeKey === item.dataKey);
                            const percentage = totalAmount > 0 ? ((item.value / totalAmount) * 100).toFixed(1) : 0;

                            return (
                                <div key={item.dataKey} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: sliceData?.color || '#ccc' }}></div>
                                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                                            {sliceData?.name?.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*/u, '') || 'Unknown'}
                                        </span>
                                    </div>
                                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>
                                        {percentage}%
                                    </span>
                                </div>
                            );
                        })}
                </div>
            </div>
        );
    }
    return null;
};


const MonthlyView = ({ userId, userProfile, selectedWallet }) => {
    const { expenses, loading: expLoading, error: expError } = useExpenses(userId);
    const { categories, loading: catLoading } = useCategories(userId);
    const { categoryDictionary } = useCategoryDictionary(userId);
    const { monthStartDay, trendPreference, updateTrendPreference, loading: setLoading } = useSettings(userId);
    const isMobile = useIsMobile();

    const formatAmt = (val) => {
        const num = val || 0;
        return num.toLocaleString(language || 'es-AR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        });
    };

    const [refDate, setRefDate] = useState(() => new Date());
    const [expandedCategories, setExpandedCategories] = useState({});
    const [direction, setDirection] = useState('');

    const [selectedPieCurrency, setSelectedPieCurrency] = useState('ARS'); // Default, will update via effect
    const [selectedBarCurrency, setSelectedBarCurrency] = useState('ARS');

    const { t, language, formatDate } = useLanguage();

    // Clear animation class after it plays
    useEffect(() => {
        if (direction !== '') {
            const timer = setTimeout(() => setDirection(''), 300);
            return () => clearTimeout(timer);
        }
    }, [direction]);

    const toggleCategory = (cat) => {
        setExpandedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
    };

    const currentPeriod = useMemo(() => getAccountingMonthRange(refDate, monthStartDay), [refDate, monthStartDay]);

    const prevPeriod = useMemo(() => {
        const prevRef = new Date(currentPeriod.start);
        prevRef.setDate(prevRef.getDate() - 2); // Ensure we step back definitively into prev accounting period
        return getAccountingMonthRange(prevRef, monthStartDay);
    }, [currentPeriod, monthStartDay]);

    const nowPeriod = useMemo(() => getAccountingMonthRange(new Date(), monthStartDay), [monthStartDay]);

    const maxGlobalDate = useMemo(() => {
        if (!expenses.length) return new Date();
        const maxStr = expenses.reduce((max, exp) => exp.date > max ? exp.date : max, expenses[0].date);
        return new Date(`${maxStr}T12:00:00`);
    }, [expenses]);

    const maxGlobalPeriod = useMemo(() => getAccountingMonthRange(maxGlobalDate, monthStartDay), [maxGlobalDate, monthStartDay]);

    // We can navigate into the future strictly up to the maximum projected installment date or the current real-world month.
    const maxAllowedPeriodStart = Math.max(nowPeriod.start.getTime(), maxGlobalPeriod.start.getTime());

    const isAtOrPastMaxLimit = currentPeriod.start.getTime() >= maxAllowedPeriodStart;
    const isCurrentPeriod = currentPeriod.start.getTime() === nowPeriod.start.getTime();

    const getTodayAmount = () => {
        const todayD = new Date();
        const y = todayD.getFullYear();
        const m = String(todayD.getMonth() + 1).padStart(2, '0');
        const d = String(todayD.getDate()).padStart(2, '0');
        const todayStr = `${y}-${m}-${d}`;

        let sum = 0;
        expenses.forEach(e => {
            if (e.date === todayStr && (e.moneda || 'ARS') === (currentCurAggs?.primary?.currency || 'ARS')) {
                sum += (e.montoTotal || 0);
            }
        });
        return sum;
    };

    const handlePrevMonth = () => {
        setDirection('slide-enter-left');
        const d = new Date(currentPeriod.start);
        d.setDate(d.getDate() - 15);
        setRefDate(d);
    };

    const handleNextMonth = () => {
        if (isAtOrPastMaxLimit) return;
        setDirection('slide-enter-right');
        const d = new Date(currentPeriod.end);
        d.setDate(d.getDate() + 15);
        setRefDate(d);
    };

    const currentExpenses = useMemo(() => expenses.filter(exp => !exp.isLoan && !exp.isLoanPayment && isDateInRange(exp.date, currentPeriod.start, currentPeriod.end)), [expenses, currentPeriod]);
    const prevExpenses = useMemo(() => expenses.filter(exp => !exp.isLoan && !exp.isLoanPayment && isDateInRange(exp.date, prevPeriod.start, prevPeriod.end)), [expenses, prevPeriod]);

    const calcTotal = (exps) => exps.reduce((sum, exp) => sum + (exp.montoTotal || 0), 0);


    const getCurrencyAggs = (exps) => {
        const aggs = {};
        exps.forEach(exp => {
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
    };

    const currentCurAggs = useMemo(() => getCurrencyAggs(currentExpenses), [currentExpenses]);
    const prevCurAggs = useMemo(() => getCurrencyAggs(prevExpenses), [prevExpenses]);

    const primaryCur = currentCurAggs.primary;
    const currentPrimaryAmount = primaryCur ? primaryCur.amount : 0;
    const currentPrimaryCurrency = primaryCur ? primaryCur.currency : 'ARS';

    const prevPrimaryObj = prevCurAggs.primary?.currency === currentPrimaryCurrency
        ? prevCurAggs.primary
        : prevCurAggs.others.find(o => o.currency === currentPrimaryCurrency);
    const prevPrimaryAmount = prevPrimaryObj ? prevPrimaryObj.amount : 0;

    const variation = prevPrimaryAmount === 0 ? 0 : ((currentPrimaryAmount - prevPrimaryAmount) / prevPrimaryAmount) * 100;
    const trend = variation > 0 ? 'up' : variation < 0 ? 'down' : 'neutral';

    // Auto-update pie and bar chart default currency when month changes to the new primary currency
    useEffect(() => {
        if (currentPrimaryCurrency) {
            setSelectedPieCurrency(currentPrimaryCurrency);
            setSelectedBarCurrency(currentPrimaryCurrency);
        }
    }, [currentPrimaryCurrency]);

    const activeCurrencies = Object.keys(currentCurAggs.primary ?
        { [currentPrimaryCurrency]: true, ...currentCurAggs.others.reduce((acc, o) => ({ ...acc, [o.currency]: true }), {}) } : {}
    );

    const categoriesMap = currentExpenses.reduce((acc, exp) => {
        const catName = exp.categoria || t('uncategorized');
        if (!acc[catName]) {
            // Find matched category from Firestore payload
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

    const groupedCategories = Object.values(categoriesMap).sort((a, b) => b.total - a.total);

    const pieData = groupedCategories.map(g => {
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

    // Calculate percentage based only on the selected currency's total
    const currencyTotalSum = pieData.reduce((sum, item) => sum + item.value, 0);

    // Trim to top 6 explicitly for the pie chart and bundle the rest
    const trimmedPieData = pieData.slice(0, 6).map(item => ({
        ...item,
        percentage: currencyTotalSum > 0 ? ((item.value / currencyTotalSum) * 100).toFixed(1) : 0
    }));

    const otherPieTotal = pieData.slice(6).reduce((sum, item) => sum + item.value, 0);
    if (otherPieTotal > 0) {
        trimmedPieData.push({
            name: t('other'),
            value: otherPieTotal,
            icon: '📦',
            percentage: currencyTotalSum > 0 ? ((otherPieTotal / currencyTotalSum) * 100).toFixed(1) : 0
        });
    }

    const barLegendData = groupedCategories.map(g => {
        const currencyData = g.currencies[selectedBarCurrency];
        return { name: g.name, value: currencyData ? currencyData.amount : 0 };
    }).filter(d => d.value > 0).sort((a, b) => b.value - a.value);

    const barCategoriesList = barLegendData.slice(0, 6).map((item, index) => ({
        name: item.name,
        safeKey: `cat_${index}`,
        color: COLORS[index % COLORS.length]
    }));
    if (barLegendData.length > 6) {
        barCategoriesList.push({
            name: t('other'),
            safeKey: 'cat_other',
            color: COLORS[barCategoriesList.length % COLORS.length]
        });
    }

    const dailyData = useMemo(() => {
        if (!currentExpenses) return [];

        const days = [];
        let curr = new Date(currentPeriod.start);
        const end = new Date(currentPeriod.end);

        while (curr <= end) {
            const y = curr.getFullYear();
            const m = String(curr.getMonth() + 1).padStart(2, '0');
            const dStr = String(curr.getDate()).padStart(2, '0');
            const fullDateStr = `${y}-${m}-${dStr}`;

            const dayObj = {
                dateStr: fullDateStr,
                fullDateStr: fullDateStr,
                name: curr.getDate().toString(),
                total: 0
            };
            // initialize keys so Recharts picks them up seamlessly
            barCategoriesList.forEach(c => { dayObj[c.safeKey] = 0; });
            days.push(dayObj);

            curr.setDate(curr.getDate() + 1);
        }

        currentExpenses.forEach(exp => {
            if ((exp.moneda || 'ARS') === selectedBarCurrency) {
                const dayMatch = days.find(d => d.dateStr === exp.date);
                if (dayMatch) {
                    dayMatch.total += (exp.montoTotal || 0);
                    const catName = exp.categoria || t('uncategorized');
                    const legendMatch = barCategoriesList.find(c => c.name === catName);
                    if (legendMatch) {
                        dayMatch[legendMatch.safeKey] += (exp.montoTotal || 0);
                    } else if ('cat_other' in dayMatch) {
                        dayMatch['cat_other'] += (exp.montoTotal || 0);
                    }
                }
            }
        });

        return days;
    }, [currentExpenses, selectedBarCurrency, currentPeriod, JSON.stringify(barCategoriesList), t]);



    if (expError && (expError.message?.includes('403') || expError.code === 'permission-denied')) return <Error403Page />;
    if (expLoading || setLoading || catLoading) return <DashboardSkeleton />;

    const renderMetrics = () => (
        <div className="metric-grid">
            <MetricCard
                title={t('totalSpent')}
                value={formatCurrencyWithSymbol(formatAmt(currentPrimaryAmount), currentPrimaryCurrency)}
                subtext={prevPrimaryAmount > 0 ? `${variation > 0 ? '+' : ''}${variation.toFixed(1)}% ${t('vsPrevMonth')}` : t('noPrevData')}
                trend={trend}
                icon={DollarSign}
                badge={primaryCur ? primaryCur.currency : null}
                iconColor={selectedWallet ? (selectedWallet.color || '#a78bfa') : (userProfile?.personalWalletColor || '#22c55e')}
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
                        value={formatCurrencyWithSymbol(Math.round(currentPrimaryAmount / (new Date().getDate() || 30)).toLocaleString(language || 'es-AR'), currentPrimaryCurrency)}
                        subtext={`${t('todaySpend') || 'Gasto de hoy'} ${formatCurrencyWithSymbol(formatAmt(getTodayAmount()), currentPrimaryCurrency)}`}
                        icon={Activity}
                        badge={primaryCur ? primaryCur.currency : null}
                    />
                    <MetricCard
                        title={t('transactions')}
                        value={currentExpenses.length}
                        subtext={`${prevExpenses.length} ${t('lastMonthStr')}`}
                        icon={ListOrdered}
                    />
                </>
            )}
        </div>
    );

    const renderList = () => (
        <div className="glass-panel" style={{ padding: isMobile ? '12px' : '16px', borderRadius: '16px' }}>
            <h2 className="panel-title">{t('categorizedExpenses')}</h2>

            <div className="categories-list" style={{ marginTop: '16px' }}>
                {groupedCategories.length === 0 ? (
                    <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        {t('noExpenses')}
                    </div>
                ) : groupedCategories.map(cat => (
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
                                        onClick={() => exp.isProjected ? alert(t('cannotEditProjected')) : null}
                                        style={{
                                            cursor: exp.isProjected ? 'not-allowed' : 'pointer',
                                            display: 'grid', gridTemplateColumns: isMobile ? '45px 1fr 115px' : '36px 1fr 100px 130px',
                                            gap: isMobile ? '8px 12px' : '8px', padding: isMobile ? '8px 12px' : '8px 16px', marginLeft: isMobile ? '0' : '16px', alignItems: 'center', borderBottom: '1px dashed rgba(255,255,255,0.05)'
                                        }}>
                                        <div className="expense-date" style={{ color: 'var(--text-secondary)', fontSize: '11px', opacity: 0.7 }}>{formatDate(exp.date, { day: '2-digit', month: '2-digit' })}</div>
                                        <div className="expense-note" style={{ flex: 1, fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            {isMobile ? (
                                                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                                                    {exp.gastoCompartido === 'Yes' && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#38bdf8' }} />}
                                                    {exp.isSubscription && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b' }} />}
                                                    {exp.cuotas > 1 && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />}
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                                    {exp.gastoCompartido === 'Yes' && <span className="shared-pill" style={{ padding: '2px 6px', fontSize: '10px', margin: 0 }}>{t('sharedText') || 'Compartido'}</span>}
                                                    {exp.isSubscription && <span className="subscription-pill" style={{ padding: '2px 6px', fontSize: '10px', margin: 0 }}>{exp.subscriptionFrequency === 'annual' ? (t('sub_annual') || 'Suscripción anual') : (t('sub_monthly') || 'Suscripción mensual')}</span>}
                                                    {exp.cuotas > 1 && <span className="installment-pill" style={{ padding: '2px 6px', fontSize: '10px', margin: 0 }}>{exp.installment ? `(${exp.installment.current}/${exp.installment.total})` : `(1/${exp.cuotas})`}</span>}
                                                </div>
                                            )}
                                            {exp.nota && (
                                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1, maxWidth: isMobile ? '120px' : '200px', paddingLeft: isMobile ? '0' : '4px', color: isMobile ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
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
    );

    const renderCharts = () => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-panel chart-card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h3 className="panel-title" style={{ border: 'none', marginBottom: 0 }}>{t('distribution')}</h3>
                    {activeCurrencies.length > 0 && (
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
                    )}
                </div>
                <div className="chart-wrapper" onClickCapture={(e) => { if (!isMobile) { e.stopPropagation(); e.preventDefault(); } }}>
                    {trimmedPieData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <PieChart>
                                <Pie data={trimmedPieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" stroke="none">
                                    {trimmedPieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <RechartsTooltip content={<CustomPieTooltip language={language} currency={selectedPieCurrency} />} cursor={{ fill: 'transparent' }} />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)', fontSize: '14px' }}>
                            {t('noExpenses')} en {selectedPieCurrency}
                        </div>
                    )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                    {trimmedPieData.map((entry, index) => (
                        <div key={entry.name} style={{ display: 'flex', alignItems: 'center', fontSize: '12px', color: 'var(--text-secondary)' }}>
                            <div style={{ width: '10px', height: '10px', backgroundColor: COLORS[index % COLORS.length], borderRadius: '50%', marginRight: '6px' }}></div>
                            {entry.name.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*/u, '')}
                        </div>
                    ))}
                </div>
            </div>

        </div>
    );

    const renderDailyChart = () => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginTop: isMobile ? '0' : '24px' }}>
            <div className="glass-panel chart-card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h3 className="panel-title" style={{ border: 'none', marginBottom: 0 }}>
                        Desglose de <span style={{ textTransform: 'capitalize' }}>{currentPeriod.start.toLocaleString(language || 'es-AR', { month: 'long' })}</span>
                    </h3>
                    {activeCurrencies.length > 0 && (
                        <select
                            value={selectedBarCurrency}
                            onChange={(e) => setSelectedBarCurrency(e.target.value)}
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
                    )}
                </div>
                <div className="chart-wrapper" onClickCapture={(e) => { if (!isMobile) { e.stopPropagation(); e.preventDefault(); } }}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                        <BarChart data={dailyData}>
                            <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} />
                            <RechartsTooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip t={t} language={language} currency={selectedBarCurrency} formatDate={formatDate} categoriesDict={barCategoriesList} />} />
                            {barCategoriesList.map((category) => (
                                <Bar
                                    key={category.safeKey}
                                    dataKey={category.safeKey}
                                    stackId="a"
                                    fill={category.color}
                                    activeBar={false}
                                />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );

    return (
        <div>
            <div className="period-control">
                <button className="btn-icon" onPointerDown={handlePrevMonth}><ChevronLeft /></button>
                <PeriodScroller
                    label={formatMonthLabel(currentPeriod.start, currentPeriod.end, language)}
                    direction={direction}
                    onPrev={handlePrevMonth}
                    onNext={handleNextMonth}
                    disableNext={isAtOrPastMaxLimit}
                />
                <button
                    className="btn-icon"
                    onPointerDown={handleNextMonth}
                    disabled={isAtOrPastMaxLimit}
                    style={{ opacity: isAtOrPastMaxLimit ? 0.3 : 1 }}
                    title={isAtOrPastMaxLimit ? t('futureDisabled') : ''}
                >
                    <ChevronRight />
                </button>
            </div>

            {!isCurrentPeriod && (
                <div className="jump-to-present" style={{ touchAction: 'manipulation' }} onPointerDown={() => {
                    setDirection('slide-enter-right');
                    setRefDate(new Date());
                }}>
                    <RotateCcw size={14} /> {t('backToCurrentMonth')}
                </div>
            )}

            <div className={`period-wrapper ${direction}`}>
                {isMobile ? (
                    <div className="mobile-layout" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {renderMetrics()}
                        {renderList()}
                        {renderCharts()}
                        {renderDailyChart()}
                    </div>
                ) : (
                    <div className="desktop-layout">
                        {renderMetrics()}
                        <div className="dashboard-grid">
                            <div className="pane-left">
                                {renderList()}
                            </div>
                            <div className="pane-right">
                                {renderCharts()}
                            </div>
                        </div>
                        {renderDailyChart()}
                    </div>
                )}
            </div>
        </div>
    );
};

export default MonthlyView;
