import React, { useState, useMemo, useEffect } from 'react';
import { useExpenses } from '../hooks/useExpenses';
import { useCategories } from '../hooks/useCategories';
import { useCategoryDictionary } from '../hooks/useCategoryDictionary';
import { useLanguage } from '../contexts/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { formatCurrencyWithSymbol } from '../utils/currencies';
import { ChevronDown, ChevronUp, Trash2, Edit2, Filter, Check, X, AlertTriangle } from 'lucide-react';
import EditExpenseModal from './EditExpenseModal';
import DeleteSubscriptionModal from './DeleteSubscriptionModal';
import LocationPin, { hasValidLocation } from './LocationPin';
import ActiveLoansSection from './ActiveLoansSection';
import WalletSection from './WalletSection';
import { ActivitySkeleton } from './SkeletonLoader';
import { auth, db } from '../firebase';
import { doc, deleteDoc, updateDoc, arrayUnion, getDoc } from 'firebase/firestore';
import { deleteLoan } from '../services/loanService';
import { deleteWalletExpense } from '../services/walletService';
import { decrementCategoryUsageByName } from '../services/categoryService';
import { decrementPaymentTypeUsageByName } from '../services/paymentService';
import { decrementCurrencyUsageByCode } from '../services/currencyService';
import { useWallets } from '../hooks/useWallets';
import { createPortal } from 'react-dom';

const ActivityView = ({ userId, userProfile, selectedWallet }) => {
    const { expenses, activeLoans, loading } = useExpenses(userId, 12);
    const { wallets, walletExpenses } = useWallets(userId);
    const { categories, loading: catLoading } = useCategories(userId);
    const { categoryDictionary } = useCategoryDictionary(userId);
    const { t, language, formatDate } = useLanguage();
    const isMobile = useIsMobile();

    const formatCurrencyInput = (val, prevVal = '') => {
        if (!val) return '';
        let newVal = val.toString();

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
            const dots = newVal.match(/\./g);
            if (!newVal.includes(',') && dots && dots.length === 1) {
                const afterDot = newVal.split('.')[1];
                if (afterDot.length <= 2) {
                    newVal = newVal.replace('.', ',');
                }
            }
        }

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

    const formatAmt = (val) => {
        const num = val || 0;
        return num.toLocaleString('es-AR', {
            minimumFractionDigits: (isMobile && num % 1 === 0) ? 0 : 2,
            maximumFractionDigits: 2
        });
    };
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [tFilters, setTFilters] = useState({
        amountOp: 'eq', amountVal: '', currency: '',
        text: '', category: '', type: '', paymentType: '',
        month: '', year: '', day: '',
        isSubscription: false, isInstallment: false, isShared: false, isLoan: false,
        note: ''
    });
    const [expandedInstallments, setExpandedInstallments] = useState({});
    const [expandedActionId, setExpandedActionId] = useState(null);
    const [editingExpense, setEditingExpense] = useState(null);
    const [subscriptionToDelete, setSubscriptionToDelete] = useState(null);
    const [expenseToDelete, setExpenseToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [collapsedDays, setCollapsedDays] = useState(() => new Set());

    useEffect(() => {
        if (tFilters.month && tFilters.day) {
            const year = tFilters.year ? parseInt(tFilters.year) : new Date().getFullYear();
            const month = parseInt(tFilters.month);
            const maxDays = new Date(year, month, 0).getDate();
            if (parseInt(tFilters.day) > maxDays) {
                setTFilters(prev => ({ ...prev, day: String(maxDays).padStart(2, '0') }));
            }
        }
    }, [tFilters.month, tFilters.year, tFilters.day]);

    const getActiveFilterPills = () => {
        const pills = [];
        if (tFilters.amountVal) {
            const opMap = { eq: '=', gt: '>', lt: '<' };
            pills.push(`Monto ${opMap[tFilters.amountOp] || ''} ${tFilters.amountVal}`);
        }
        if (tFilters.currency) pills.push(`Moneda: ${tFilters.currency}`);
        if (tFilters.year || tFilters.month || tFilters.day) {
            const parts = [];
            if (tFilters.day) parts.push(tFilters.day);
            if (tFilters.month) {
                const d = new Date(2000, parseInt(tFilters.month) - 1, 1);
                let mName = d.toLocaleString(language === 'en' ? 'en-US' : 'es-AR', { month: 'short' });
                mName = mName.charAt(0).toUpperCase() + mName.slice(1);
                parts.push(mName);
            }
            if (tFilters.year) parts.push(tFilters.year);
            pills.push(`Fecha: ${parts.join(' ')}`);
        }
        if (tFilters.category) {
            const catObj = categories.find(c => c.name === tFilters.category);
            pills.push(`Cat: ${catObj && catObj.icon ? catObj.icon + ' ' : ''}${tFilters.category}`);
        }
        if (tFilters.paymentType) pills.push(`Pago: ${tFilters.paymentType}`);
        if (tFilters.note) pills.push(`Nota: "${tFilters.note}"`);
        if (tFilters.isSubscription) pills.push('Suscripción');
        if (tFilters.isInstallment) pills.push('Cuotas');
        if (tFilters.isShared) pills.push('Compartido');
        if (tFilters.isLoan) pills.push(t('label_loan') || 'Préstamo');
        return pills;
    };
    const activeFilterPills = getActiveFilterPills();
    const hasActiveFilters = activeFilterPills.length > 0;

    const clearFilters = () => setTFilters({
        amountOp: 'eq', amountVal: '', currency: '',
        isSubscription: false, isInstallment: false, isShared: false, isLoan: false,
        day: '', month: '', year: '', paymentType: '', category: '', note: ''
    });

    // Single memoized base — runs ONCE per filter change, not 8 times
    const filteredBase = useMemo(() => {
        const now = new Date();
        const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        return expenses.filter(exp => {
            // 1. Future Projection Baseline Default Rule
            const baseDate = exp.originalDate || exp.date;
            const expMonthStr = baseDate.substring(0, 7);
            if (expMonthStr > currentMonthStr) return false;

            // 2. Amount Filter
            if (tFilters.amountVal) {
                const val = parseCurrencyToFloat(tFilters.amountVal);
                if (!isNaN(val)) {
                    // Check against both the user's portion (montoTotal) AND the full ticket amount if it exists
                    const checkAmt = (amt) => {
                        if (tFilters.amountOp === 'gt') return amt > val;
                        if (tFilters.amountOp === 'lt') return amt < val;
                        // For 'eq', account for minor floating point differences
                        if (tFilters.amountOp === 'eq') return Math.abs(amt - val) < 0.01;
                        return false;
                    };

                    const matchesOwn = checkAmt(exp.montoTotal);
                    const matchesTicket = exp.montoTotalTicket ? checkAmt(exp.montoTotalTicket) : false;

                    if (!matchesOwn && !matchesTicket) return false;
                }
            }

            // 3. Currency Filter
            if (tFilters.currency && (exp.moneda || 'ARS') !== tFilters.currency) return false;

            // 4. Type Flags
            if (tFilters.isSubscription && !exp.isSubscription) return false;
            if (tFilters.isInstallment && !exp.installment) return false;
            if (tFilters.isShared && exp.gastoCompartido !== 'Yes') return false;
            if (tFilters.isLoan && !exp.isLoan && !exp.isLoanPayment) return false;

            // 5. Date Filters
            const refDate = exp.originalDate || exp.date;
            if (tFilters.year && !refDate.startsWith(tFilters.year)) return false;
            if (tFilters.month && refDate.split('-')[1] !== String(tFilters.month).padStart(2, '0')) return false;
            if (tFilters.day && refDate.split('-')[2] !== String(tFilters.day).padStart(2, '0')) return false;

            // 6. Metadata Filters
            if (tFilters.paymentType && exp.tipoPago !== tFilters.paymentType) return false;
            if (tFilters.category && (exp.categoria || t('uncategorized')) !== tFilters.category) return false;

            // 7. Note Text Search
            if (tFilters.note) {
                if (!exp.nota) return false;
                if (!exp.nota.toLowerCase().includes(tFilters.note.toLowerCase())) return false;
            }

            return true;
        });
    }, [expenses, tFilters, t]);

    // All dropdowns derive from filteredBase — no extra array passes
    const uniqueCurrencies = useMemo(() =>
        [...new Set(filteredBase.map(e => e.moneda || 'ARS'))].sort()
        , [filteredBase]);

    const uniquePaymentTypes = useMemo(() =>
        [...new Set(filteredBase.map(e => e.tipoPago).filter(Boolean))].sort()
        , [filteredBase]);

    const uniqueCategories = useMemo(() => {
        const usedCats = [...new Set(filteredBase.map(e => e.categoria).filter(Boolean))].sort();
        return usedCats.map(name => {
            if (name === 'Préstamo' || name === t('label_loan')) return { id: name, name: name, icon: '🤝' };
            const found = categories.find(c => c.name === name);
            if (found) return found;
            return { id: name, name: name, icon: '' };
        });
    }, [filteredBase, categories, t]);

    const uniqueYears = useMemo(() => {
        const years = filteredBase.map(e => (e.originalDate || e.date).split('-')[0]).filter(Boolean);
        const currentYear = new Date().getFullYear().toString();
        if (!years.includes(currentYear)) years.push(currentYear);
        return [...new Set(years)].sort((a, b) => b.localeCompare(a));
    }, [filteredBase]);

    const uniqueMonths = useMemo(() =>
        [...new Set(filteredBase.map(e => (e.originalDate || e.date).split('-')[1]).filter(Boolean))].sort()
        , [filteredBase]);

    const uniqueDays = useMemo(() =>
        [...new Set(filteredBase.map(e => (e.originalDate || e.date).split('-')[2]).filter(Boolean))].sort()
        , [filteredBase]);

    const toggleDayCollapse = (dateStr) => {
        setCollapsedDays(prev => {
            const next = new Set(prev);
            if (next.has(dateStr)) {
                next.delete(dateStr);
            } else {
                next.add(dateStr);
            }
            return next;
        });
    };

    const executeCancelFuture = async () => {
        if (!subscriptionToDelete) return;
        try {
            const originalRef = doc(db, 'users', userId, 'expenses', subscriptionToDelete.originalId || subscriptionToDelete.id);
            let expiryMonth;
            if (subscriptionToDelete.isProjected) {
                // Cancel exactly from the projected month they tapped on
                expiryMonth = `${subscriptionToDelete.date.substring(0, 7)}-01`;
            } else {
                // If they tapped the original root expense, cancel starting from current realtime month
                const now = new Date();
                expiryMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
            }
            await updateDoc(originalRef, { subscriptionExpiry: expiryMonth });
            setSubscriptionToDelete(null);
            setExpandedActionId(null);
        } catch (err) {
            console.error(err);
        }
    };

    const executeDeleteEntirely = async () => {
        if (!subscriptionToDelete) return;
        try {
            const targetId = subscriptionToDelete.originalId || subscriptionToDelete.id;
            await deleteDoc(doc(db, 'users', userId, 'expenses', targetId));

            // Fire and forget usage decrements for the deleted subscription
            decrementCategoryUsageByName(subscriptionToDelete.categoria, userId).catch(e => console.error(e));
            decrementPaymentTypeUsageByName(subscriptionToDelete.tipoPago, userId).catch(e => console.error(e));
            decrementCurrencyUsageByCode(subscriptionToDelete.moneda, userId).catch(e => console.error(e));

            setSubscriptionToDelete(null);
            setExpandedActionId(null);
        } catch (err) {
            console.error("Error deleting:", err);
        }
    };

    const executeDeleteSingle = async () => {
        if (!subscriptionToDelete) return;
        try {
            const originalRef = doc(db, 'users', userId, 'expenses', subscriptionToDelete.originalId || subscriptionToDelete.id);
            const targetMonth = subscriptionToDelete.date.substring(0, 7);

            await updateDoc(originalRef, {
                deletedProjections: arrayUnion(targetMonth)
            });

            setSubscriptionToDelete(null);
            setExpandedActionId(null);
        } catch (err) {
            console.error("Error deleting single projection:", err);
        }
    };

    const handleDelete = async (exp, e) => {
        e.stopPropagation();

        if (exp.isSubscription) {
            setSubscriptionToDelete(exp);
            return;
        }

        setExpenseToDelete(exp);
    };

    const confirmDeleteExpense = async () => {
        if (!expenseToDelete) return;
        setIsDeleting(true);

        try {
            const targetId = expenseToDelete.originalId || expenseToDelete.id;

            if (expenseToDelete.isLoan) {
                const loanSnap = await getDoc(doc(db, 'users', userId, 'loans', expenseToDelete.loanId));
                if (loanSnap.exists()) {
                    await deleteLoan(userId, { id: loanSnap.id, ...loanSnap.data() });
                } else {
                    await deleteDoc(doc(db, 'users', userId, 'expenses', targetId));
                }
            } else {
                await deleteDoc(doc(db, 'users', userId, 'expenses', targetId));
            }

            // Sync decrements if it's a standard or subscription-grouped explicit expense
            // Only decrement if it's not an installment, or if it's the very first installment of the batch group to balance the single increment that fired on creation.
            if (!expenseToDelete.installment || expenseToDelete.installment.current === 1) {
                decrementCategoryUsageByName(expenseToDelete.categoria, userId).catch(e => console.error(e));
                decrementPaymentTypeUsageByName(expenseToDelete.tipoPago, userId).catch(e => console.error(e));
                decrementCurrencyUsageByCode(expenseToDelete.moneda, userId).catch(e => console.error(e));
            }

            setExpandedActionId(null);
        } catch (err) {
            console.error("Error deleting:", err);
        } finally {
            setIsDeleting(false);
            setExpenseToDelete(null);
        }
    };

    const handleEdit = (exp, e) => {
        e.stopPropagation();
        if (exp.isProjected) {
            if (!window.confirm(t('edit_projected_warning') || 'Edit original subscription?')) return;
        }
        setEditingExpense(exp);
        setExpandedActionId(null);
    };

    const handleDeleteWalletExpense = async (exp) => {
        if (window.confirm(t('delete_confirmation') || 'Are you sure?')) {
            await deleteWalletExpense(userId, exp.id);
        }
    };

    const toggleInstallment = (id, e) => {
        e.stopPropagation();
        setExpandedInstallments(prev => ({ ...prev, [id]: !prev[id] }));
    };

    // Timeline groups from filteredBase directly — no second filter pass needed
    const timelineGroups = useMemo(() => {
        const groups = {};

        filteredBase.forEach(exp => {
            const dateStr = exp.originalDate || exp.date;
            if (!groups[dateStr]) groups[dateStr] = [];
            groups[dateStr].push(exp);
        });

        // Sort groups descending (newest to oldest)
        return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
    }, [filteredBase]);

    if (loading || catLoading) return <ActivitySkeleton />;

    return (
        <div className="page--scrollable activity-container pop-in">
            <div className="page-inner">
                <div style={{ marginBottom: isFilterOpen ? '24px' : '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h2 className="panel-title" style={{ marginBottom: 0, borderBottom: 'none', fontSize: '24px', textTransform: 'capitalize' }}>{t('activity') || 'Actividad'}</h2>
                        <button
                            onPointerDown={() => setIsFilterOpen(!isFilterOpen)}
                            className="btn-icon"
                            style={{
                                background: isFilterOpen ? 'var(--primary-violet)' : 'var(--bg-card)',
                                color: isFilterOpen ? 'white' : 'var(--text-secondary)',
                                border: '1px solid ' + (isFilterOpen ? 'var(--primary-violet)' : 'var(--border-light)'),
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: isMobile ? '0' : '8px',
                                padding: isMobile ? '0' : '8px 16px',
                                borderRadius: isMobile ? '50%' : '12px',
                                width: isMobile ? '40px' : 'auto',
                                height: isMobile ? '40px' : 'auto',
                                outline: 'none',
                                fontWeight: 600,
                                flexShrink: 0,
                                touchAction: 'manipulation',
                                userSelect: 'none'
                            }}
                        >
                            <Filter size={isMobile ? 18 : 16} /> {!isMobile && t('filter_by')}
                        </button>
                    </div>

                    {!isFilterOpen && hasActiveFilters && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500, marginRight: '2px' }}>Filtros:</span>
                            {activeFilterPills.map((pill, idx) => (
                                <span key={idx} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', color: 'var(--text-primary)' }}>
                                    {pill}
                                </span>
                            ))}
                            <button onClick={clearFilters} style={{ fontSize: '12px', color: 'var(--primary-violet)', textDecoration: 'underline', marginLeft: '6px', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                {t('clear_filters') || 'Limpiar Filtros'}
                            </button>
                        </div>
                    )}
                </div>

                {isFilterOpen && (
                    <div className="glass-panel" style={{ padding: isMobile ? '16px 12px' : '20px', marginBottom: '24px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: isMobile ? '16px' : '20px', borderLeft: '4px solid var(--primary-violet)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(auto-fit, minmax(150px, 1fr))', gap: isMobile ? '12px' : '16px' }}>
                            {/* Amount */}
                            <div className="setting-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t('filter_amount')}</label>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <div style={{ position: 'relative', width: '42px', flexShrink: 0, background: 'var(--bg-input)', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                                        <select className="number-input" style={{ width: '100%', height: '100%', padding: '8px', fontSize: '14px', opacity: 0, cursor: 'pointer', zIndex: 1, position: 'relative' }} value={tFilters.amountOp} onChange={e => setTFilters({ ...tFilters, amountOp: e.target.value })}>
                                            <option value="eq">Exactamente (=)</option>
                                            <option value="gt">Mayor a (&gt;)</option>
                                            <option value="lt">Menor a (&lt;)</option>
                                        </select>
                                        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', color: 'var(--text-primary)', fontSize: '14px', borderRadius: '12px' }}>
                                            {tFilters.amountOp === 'eq' ? '=' : tFilters.amountOp === 'gt' ? '>' : '<'}
                                        </div>
                                    </div>
                                    <input type="text" inputMode="decimal" pattern="[0-9,\.]*" className="number-input" style={{ padding: '8px', flex: 1, fontSize: '14px', minWidth: 0 }} placeholder="0,00" value={tFilters.amountVal} onChange={e => setTFilters({ ...tFilters, amountVal: formatCurrencyInput(e.target.value, tFilters.amountVal) })} />
                                </div>
                            </div>

                            {/* Currency */}
                            <div className="setting-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t('filter_currency')}</label>
                                <select className="number-input" style={{ padding: '8px', fontSize: '14px' }} value={tFilters.currency} onChange={e => setTFilters({ ...tFilters, currency: e.target.value })}>
                                    <option value="">Todas</option>
                                    {uniqueCurrencies.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>

                            {/* Note */}
                            <div className="setting-group" style={{ margin: 0, gridColumn: isMobile ? '1 / -1' : 'auto' }}>
                                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Nota</label>
                                <input type="text" className="number-input" style={{ padding: '8px', fontSize: '14px', width: '100%' }} placeholder="Buscar texto" value={tFilters.note} onChange={e => setTFilters({ ...tFilters, note: e.target.value })} />
                            </div>

                            {/* Date */}
                            <div className="setting-group" style={{ margin: 0, gridColumn: isMobile ? '1 / -1' : 'span 2' }}>
                                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Fecha</label>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <select className="number-input" style={{ padding: '8px', flex: 0.8, fontSize: '14px', minWidth: 0, appearance: 'none', textAlign: 'center' }} value={tFilters.day} onChange={e => setTFilters({ ...tFilters, day: e.target.value })}>
                                        <option value="">Día</option>
                                        {uniqueDays.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                    <select className="number-input" style={{ padding: '8px', flex: 1.2, fontSize: '14px', appearance: 'none', minWidth: 0, textAlign: 'center' }} value={tFilters.month} onChange={e => setTFilters({ ...tFilters, month: e.target.value })}>
                                        <option value="">Mes</option>
                                        {uniqueMonths.map(monthNum => {
                                            const date = new Date(2000, parseInt(monthNum) - 1, 1);
                                            let monthName = date.toLocaleString(language === 'en' ? 'en-US' : 'es-AR', { month: isMobile ? 'short' : 'long' });
                                            monthName = monthName.charAt(0).toUpperCase() + monthName.slice(1);
                                            return <option key={monthNum} value={monthNum}>{monthName}</option>;
                                        })}
                                    </select>
                                    <select className="number-input" style={{ padding: '8px', flex: 1, fontSize: '14px', minWidth: 0, appearance: 'none', textAlign: 'center' }} value={tFilters.year} onChange={e => setTFilters({ ...tFilters, year: e.target.value })}>
                                        <option value="">Año</option>
                                        {uniqueYears.map(y => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                </div>
                            </div>

                            {/* Categories */}
                            <div className="setting-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t('category_placeholder') || 'Category'}</label>
                                <select className="number-input" style={{ padding: '8px', fontSize: '14px', textTransform: 'capitalize' }} value={tFilters.category} onChange={e => setTFilters({ ...tFilters, category: e.target.value })}>
                                    <option value="">Todas</option>
                                    {uniqueCategories.map(c => <option key={c.id} value={c.name}>{c.icon ? `${c.icon} ` : ''}{c.name}</option>)}
                                </select>
                            </div>

                            {/* Payment Type */}
                            <div className="setting-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t('payment_type_placeholder') || 'Payment Type'}</label>
                                <select className="number-input" style={{ padding: '8px', fontSize: '14px' }} value={tFilters.paymentType} onChange={e => setTFilters({ ...tFilters, paymentType: e.target.value })}>
                                    <option value="">Todos</option>
                                    {uniquePaymentTypes.map(pt => <option key={pt} value={pt}>{pt}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Badges / Toggles & Reset */}
                        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'stretch' : 'center', flexWrap: 'wrap', gap: '16px', marginTop: isMobile ? '4px' : '0' }}>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: isMobile ? 'flex-start' : 'flex-start' }}>
                                <button onClick={() => setTFilters({ ...tFilters, isSubscription: !tFilters.isSubscription })} className="btn-icon" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '16px', background: tFilters.isSubscription ? 'rgba(245, 158, 11, 0.2)' : 'var(--bg-card)', color: tFilters.isSubscription ? '#f59e0b' : 'var(--text-secondary)', border: '1px solid ' + (tFilters.isSubscription ? 'rgba(245, 158, 11, 0.5)' : 'var(--border-light)'), flex: isMobile ? '1 1 auto' : 'none', flexShrink: 0, whiteSpace: 'nowrap', textAlign: 'center', width: 'auto', height: 'auto', minHeight: '32px' }}>
                                    {t('filter_sub')}
                                </button>
                                <button onClick={() => setTFilters({ ...tFilters, isInstallment: !tFilters.isInstallment })} className="btn-icon" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '16px', background: tFilters.isInstallment ? 'rgba(16, 185, 129, 0.2)' : 'var(--bg-card)', color: tFilters.isInstallment ? '#10b981' : 'var(--text-secondary)', border: '1px solid ' + (tFilters.isInstallment ? 'rgba(16, 185, 129, 0.5)' : 'var(--border-light)'), flex: isMobile ? '1 1 auto' : 'none', flexShrink: 0, whiteSpace: 'nowrap', textAlign: 'center', width: 'auto', height: 'auto', minHeight: '32px' }}>
                                    {t('filter_inst')}
                                </button>
                                <button onClick={() => setTFilters({ ...tFilters, isShared: !tFilters.isShared })} className="btn-icon" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '16px', background: tFilters.isShared ? 'rgba(56, 189, 248, 0.2)' : 'var(--bg-card)', color: tFilters.isShared ? '#38bdf8' : 'var(--text-secondary)', border: '1px solid ' + (tFilters.isShared ? 'rgba(56, 189, 248, 0.5)' : 'var(--border-light)'), flex: isMobile ? '1 1 auto' : 'none', flexShrink: 0, whiteSpace: 'nowrap', textAlign: 'center', width: 'auto', height: 'auto', minHeight: '32px' }}>
                                    {t('filter_shared')}
                                </button>
                                <button onClick={() => setTFilters({ ...tFilters, isLoan: !tFilters.isLoan })} className="btn-icon" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '16px', background: tFilters.isLoan ? 'rgba(239, 68, 68, 0.2)' : 'var(--bg-card)', color: tFilters.isLoan ? '#ef4444' : 'var(--text-secondary)', border: '1px solid ' + (tFilters.isLoan ? 'rgba(239, 68, 68, 0.5)' : 'var(--border-light)'), flex: isMobile ? '1 1 auto' : 'none', flexShrink: 0, whiteSpace: 'nowrap', textAlign: 'center', width: 'auto', height: 'auto', minHeight: '32px' }}>
                                    {t('label_loan') || 'Préstamos'}
                                </button>
                            </div>
                            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', justifyContent: 'flex-end', borderTop: isMobile ? '1px solid rgba(255,255,255,0.05)' : 'none', paddingTop: isMobile ? '16px' : '0' }}>
                                <button onClick={clearFilters} style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                    {t('clear_filters') || 'Limpiar Filtros'}
                                </button>
                                {hasActiveFilters ? (
                                    <button onClick={() => setIsFilterOpen(false)} title="Aplicar y ocultar filtros" className="btn-icon" style={{ background: 'var(--primary-violet)', color: 'white', padding: '8px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Check size={18} />
                                    </button>
                                ) : (
                                    <button onClick={() => setIsFilterOpen(false)} title="Cerrar panel de filtros" className="btn-icon" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)', border: '1px solid var(--border-light)', padding: '8px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <X size={18} />
                                    </button>
                                )}
                            </div>
                        </div>

                    </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {!loading && <ActiveLoansSection loans={activeLoans} />}

                    {!loading && (
                        <WalletSection
                            wallets={wallets}
                            walletExpenses={walletExpenses}
                            userId={userId}
                            onEdit={setEditingExpense}
                            onDelete={handleDeleteWalletExpense}
                        />
                    )}
                </div>

                <div className="glass-panel" style={{ padding: isMobile ? '12px' : '24px', borderRadius: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>

                        {collapsedDays.size > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
                                <button onClick={() => setCollapsedDays(new Set())} style={{ fontSize: '13px', fontWeight: 500, color: 'var(--primary-violet)', display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-card)', border: '1px solid var(--border-light)', padding: '6px 16px', borderRadius: '16px', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>
                                    <ChevronDown size={16} /> {language === 'es-AR' ? 'Expandir todo' : 'Expand all'}
                                </button>
                            </div>
                        )}

                        <div className="timeline-list">
                            {timelineGroups.length === 0 ? (
                                <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                    {t('noExpenses')}
                                </div>
                            ) : timelineGroups.map(([dateStr, items]) => (
                                <div key={dateStr} className="timeline-group" style={{ marginBottom: '24px', position: 'relative' }}>
                                    <div
                                        style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px', cursor: 'pointer', userSelect: 'none' }}
                                        onClick={() => toggleDayCollapse(dateStr)}
                                    >
                                        <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: selectedWallet ? (selectedWallet.color || '#a78bfa') : (userProfile?.personalWalletColor || '#22c55e'), border: '2px solid var(--bg-card)', zIndex: 2 }}></div>
                                        <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', margin: 0, flex: 1 }}>
                                            {formatDate(`${dateStr}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })}
                                        </h3>
                                        <div style={{ color: 'var(--text-secondary)' }}>
                                            {collapsedDays.has(dateStr) ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                                        </div>
                                    </div>

                                    {!collapsedDays.has(dateStr) && (
                                        <div style={{ borderLeft: `2px solid ${selectedWallet ? (selectedWallet.color || '#a78bfa') : (userProfile?.personalWalletColor || '#22c55e')}`, marginLeft: '5px', paddingLeft: '24px', paddingBottom: '8px' }}>
                                            <div style={{ background: 'rgba(255,255,255,0.02)', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-light)' }}>
                                                {(() => {
                                                    const groupedItems = {};
                                                    items.forEach(exp => {
                                                        const key = exp.cuotas > 1 && exp.originalId ? exp.originalId : exp.id;
                                                        if (!groupedItems[key]) groupedItems[key] = [];
                                                        groupedItems[key].push(exp);
                                                    });

                                                    const now = new Date();
                                                    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

                                                    return Object.values(groupedItems).sort((aGroup, bGroup) => {
                                                        const a = aGroup[0];
                                                        const b = bGroup[0];
                                                        const timeA = a.createdAt?.seconds || a.timestamp?.seconds || 0;
                                                        const timeB = b.createdAt?.seconds || b.timestamp?.seconds || 0;
                                                        if (timeA !== timeB) return timeB - timeA;
                                                        if (a.id && b.id) return b.id.localeCompare(a.id);
                                                        return b.montoTotal - a.montoTotal;
                                                    }).map(group => {
                                                        const isInstallmentGroup = group.length > 0 && group[0].cuotas > 1;

                                                        if (!isInstallmentGroup) {
                                                            const exp = group[0];
                                                            const isActionExpanded = expandedActionId === exp.id;
                                                            return (
                                                                <div key={exp.id}>
                                                                    <div className="expense-item"
                                                                        onClick={() => setExpandedActionId(isActionExpanded ? null : exp.id)}
                                                                        style={{
                                                                            display: 'grid', gridTemplateColumns: isMobile ? '45px 1fr 115px' : '140px 1fr 100px 130px',
                                                                            gap: isMobile ? '8px 12px' : '16px', padding: '12px 16px', borderBottom: isActionExpanded ? 'none' : '1px solid var(--border-light)', alignItems: 'center', cursor: 'pointer',
                                                                            background: isActionExpanded ? 'rgba(255, 255, 255, 0.04)' : 'transparent',
                                                                            transition: 'background 0.2s'
                                                                        }}>
                                                                        <div className="expense-date" style={{ color: exp.isLoanPayment ? '#22c55e' : (exp.isLoan ? '#ef4444' : 'var(--text-secondary)'), fontSize: isMobile ? '18px' : '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: isMobile ? 'center' : 'left' }}>
                                                                            {isMobile ? ((exp.isLoan || exp.isLoanPayment) ? '🤝' : (categories.find(c => c.name === exp.categoria)?.icon || categoryDictionary[exp.categoria] || '📁')) : ((exp.isLoan || exp.isLoanPayment) ? t('label_loan') : (exp.categoria || t('uncategorized')))}
                                                                        </div>
                                                                        <div className="expense-note" style={{ flex: 1, fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, overflow: 'hidden' }} title={exp.nota || ''}>
                                                                            {exp.gastoCompartido === 'Yes' && exp.montoTotalTicket && !(isMobile && isActionExpanded) && (
                                                                                <span className={isMobile ? "" : "shared-pill"} style={isMobile ? { width: '8px', height: '8px', borderRadius: '50%', background: '#38bdf8', display: 'inline-block', flexShrink: 0 } : { flexShrink: 0 }}>
                                                                                    {isMobile ? '' : t('sharedTag').replace('{amount}', formatCurrencyWithSymbol(formatAmt(exp.montoTotalTicket), exp.moneda || 'ARS'))}
                                                                                </span>
                                                                            )}

                                                                            {exp.isSubscription && !(isMobile && isActionExpanded) && (() => {
                                                                                if (!exp.subscriptionExpiry) {
                                                                                    return isMobile ? <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block', flexShrink: 0 }}></span> : <span className="subscription-pill" style={{ flexShrink: 0 }}>{exp.subscriptionFrequency === 'annual' ? (t('sub_annual') || 'Suscripción anual') : (t('sub_monthly') || 'Suscripción mensual')}</span>;
                                                                                }
                                                                                const expDateObj = new Date(exp.date + 'T12:00:00');
                                                                                const expiryObj = new Date(exp.subscriptionExpiry + 'T12:00:00');
                                                                                const monthDiff = (expiryObj.getFullYear() - expDateObj.getFullYear()) * 12 + (expiryObj.getMonth() - expDateObj.getMonth());
                                                                                let pillText = '';
                                                                                let isWarning = false;
                                                                                if (monthDiff <= 0) { pillText = t('expiresThisMonth') || 'Expires this month'; isWarning = true; }
                                                                                else if (monthDiff === 1) { pillText = t('expiresNextMonth') || 'Expires next month'; isWarning = true; }
                                                                                else if (monthDiff === 2) { pillText = (t('expiresSoonXMonths') || 'Expires soon ({months}m)').replace('{months}', monthDiff); isWarning = true; }
                                                                                else { pillText = (t('expiresInXMonths') || 'Expires in {months} months').replace('{months}', monthDiff); }

                                                                                if (isMobile) {
                                                                                    return <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: isWarning ? '#ef4444' : '#f59e0b', display: 'inline-block', flexShrink: 0 }}></span>;
                                                                                }
                                                                                return <span className={`subscription-pill ${isWarning ? 'warning' : ''}`} style={{ flexShrink: 0 }}>{pillText}</span>;
                                                                            })()}

                                                                            {!(isActionExpanded) && (
                                                                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1, maxWidth: isMobile ? '120px' : '200px', paddingLeft: isMobile ? '0' : '4px', color: isMobile ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{exp.nota || ''}</span>
                                                                            )}
                                                                        </div>
                                                                        {!isMobile && <div className="expense-type" style={{ color: 'var(--text-secondary)', fontSize: '13px', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: '12px', textAlign: 'center' }}>{exp.tipoPago}</div>}
                                                                        <div className="expense-amount" style={{ fontWeight: 600, color: exp.isLoanPayment ? '#22c55e' : 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                                                            <span className={`currency-pill cur-${(exp.moneda || 'ARS').toLowerCase()}`}>{exp.moneda || 'ARS'}</span>
                                                                            <span style={{ textAlign: 'right', whiteSpace: 'nowrap', color: exp.isLoanPayment ? '#22c55e' : 'inherit' }}>{exp.isLoanPayment ? '+' : ''}{formatCurrencyWithSymbol(formatAmt(Math.abs(exp.montoTotal)), exp.moneda || 'ARS', !exp.isLoanPayment)}</span>
                                                                        </div>
                                                                    </div>

                                                                    {isActionExpanded && (
                                                                        <div style={{ padding: '0 12px 12px 12px', borderBottom: '1px solid var(--border-light)', background: 'rgba(255, 255, 255, 0.04)' }}>
                                                                            {isMobile ? (
                                                                                exp.nota && (
                                                                                    <div style={{ padding: '12px 4px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'normal', wordBreak: 'break-word', display: 'flex' }}>
                                                                                        <span style={{ flex: 1 }}>{exp.nota}</span>
                                                                                    </div>
                                                                                )
                                                                            ) : (
                                                                                exp.nota && (
                                                                                    <div style={{ padding: '12px 12px 12px 124px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'normal', wordBreak: 'break-word', display: 'flex' }}>
                                                                                        <span style={{ flex: 1 }}>{exp.nota}</span>
                                                                                    </div>
                                                                                )
                                                                            )}

                                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '8px' }}>
                                                                                    <div style={{ color: 'var(--text-tertiary, rgba(255,255,255,0.4))', fontSize: '13px', fontWeight: 500 }}>
                                                                                        {(() => {
                                                                                            const expTime = exp.createdAt ? new Date(exp.createdAt.seconds * 1000) : (exp.timestamp ? new Date(exp.timestamp.seconds * 1000) : null);
                                                                                            return expTime ? expTime.toLocaleTimeString(language === 'en' ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
                                                                                        })()}
                                                                                    </div>
                                                                                    {hasValidLocation(exp.location) && (
                                                                                        <LocationPin lat={exp.location.lat ?? exp.location.latitude} lng={exp.location.lng ?? exp.location.longitude} />
                                                                                    )}
                                                                                </div>
                                                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                                                    {!exp.isLoan && !exp.isLoanPayment && (
                                                                                        <button onClick={(e) => handleEdit(exp, e)} className="btn-icon" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', padding: isMobile ? '8px' : '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-primary)', whiteSpace: 'nowrap', width: 'auto', height: 'auto', minHeight: '34px' }}>
                                                                                            <Edit2 size={isMobile ? 16 : 14} /> {!isMobile && t('edit')}
                                                                                        </button>
                                                                                    )}
                                                                                    {!exp.isLoanPayment && (
                                                                                        <button onClick={(e) => handleDelete(exp, e)} className="btn-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: isMobile ? '8px' : '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#ef4444', whiteSpace: 'nowrap', width: 'auto', height: 'auto', minHeight: '34px' }}>
                                                                                            <Trash2 size={isMobile ? 16 : 14} /> {!isMobile && t('delete_expense')}
                                                                                        </button>
                                                                                    )}
                                                                                </div>

                                                                                {isMobile && (exp.gastoCompartido === 'Yes' || exp.isSubscription) && (
                                                                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', borderLeft: '1px solid var(--border-light)', paddingLeft: '16px' }}>
                                                                                        {exp.gastoCompartido === 'Yes' && exp.montoTotalTicket && (
                                                                                            <span className="shared-pill" style={{ margin: 0 }}>
                                                                                                {t('sharedTag').replace('{amount}', formatCurrencyWithSymbol(formatAmt(exp.montoTotalTicket), exp.moneda || 'ARS'))}
                                                                                            </span>
                                                                                        )}
                                                                                        {exp.isSubscription && (() => {
                                                                                            let pillText = exp.subscriptionFrequency === 'annual' ? (t('sub_annual') || 'Suscripción anual') : (t('sub_monthly') || 'Suscripción mensual');
                                                                                            let isWarning = false;
                                                                                            if (exp.subscriptionExpiry) {
                                                                                                const expDateObj = new Date(exp.date + 'T12:00:00');
                                                                                                const expiryObj = new Date(exp.subscriptionExpiry + 'T12:00:00');
                                                                                                const monthDiff = (expiryObj.getFullYear() - expDateObj.getFullYear()) * 12 + (expiryObj.getMonth() - expDateObj.getMonth());
                                                                                                if (monthDiff <= 0) { pillText = t('expiresThisMonth') || 'Expires this month'; isWarning = true; }
                                                                                                else if (monthDiff === 1) { pillText = t('expiresNextMonth') || 'Expires next month'; isWarning = true; }
                                                                                                else if (monthDiff === 2) { pillText = (t('expiresSoonXMonths') || 'Expires soon ({months}m)').replace('{months}', monthDiff); isWarning = true; }
                                                                                                else { pillText = (t('expiresInXMonths') || 'Expires in {months} months').replace('{months}', monthDiff); }
                                                                                            }
                                                                                            return <span className={`subscription-pill ${isWarning ? 'warning' : ''}`} style={{ margin: 0 }}>{pillText}</span>;
                                                                                        })()}
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        }

                                                        // Installment Parent Group
                                                        const rep = group[0];
                                                        const key = rep.originalId || rep.id;
                                                        const isExpanded = expandedInstallments[key];
                                                        const originalTotal = rep.montoTotal * rep.cuotas;

                                                        return (
                                                            <div key={key} style={{ borderBottom: '1px solid var(--border-light)' }}>
                                                                <div className="expense-item" onClick={(e) => toggleInstallment(key, e)} style={{
                                                                    display: 'grid', gridTemplateColumns: isMobile ? '45px 1fr 115px' : '140px 1fr 100px 130px',
                                                                    gap: isMobile ? '8px 12px' : '16px', padding: '12px 16px', alignItems: 'center', cursor: 'pointer',
                                                                    background: isExpanded ? 'rgba(255, 255, 255, 0.03)' : 'transparent'
                                                                }}>
                                                                    <div className="expense-date" style={{ color: rep.isLoanPayment ? '#22c55e' : (rep.isLoan ? '#ef4444' : 'var(--text-secondary)'), fontSize: isMobile ? '18px' : '12px', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: isMobile ? 'center' : 'flex-start' }}>
                                                                        {isExpanded ? <ChevronUp size={14} color="var(--primary-violet)" /> : <ChevronDown size={14} />}
                                                                        {isMobile ? ((rep.isLoan || rep.isLoanPayment) ? '🤝' : (categories.find(c => c.name === rep.categoria)?.icon || categoryDictionary[rep.categoria] || '📁')) : ((rep.isLoan || rep.isLoanPayment) ? t('label_loan') : (rep.categoria || t('uncategorized')))}
                                                                    </div>
                                                                    <div className="expense-note" style={{ flex: 1, fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, overflow: 'hidden' }} title={rep.nota || ''}>
                                                                        {rep.gastoCompartido === 'Yes' && rep.montoTotalTicket && !(isMobile && isExpanded) && (
                                                                            <span className={isMobile ? "" : "shared-pill"} style={isMobile ? { width: '8px', height: '8px', borderRadius: '50%', background: '#38bdf8', display: 'inline-block', flexShrink: 0 } : { flexShrink: 0 }}>
                                                                                {isMobile ? '' : t('sharedTag').replace('{amount}', formatCurrencyWithSymbol(formatAmt(rep.montoTotalTicket), rep.moneda || 'ARS'))}
                                                                            </span>
                                                                        )}
                                                                        {!(isMobile && isExpanded) && (
                                                                            <span className={isMobile ? "" : "installment-pill"} style={isMobile ? { width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block', flexShrink: 0 } : { flexShrink: 0 }}>
                                                                                {isMobile ? '' : (t('installments_tag_general') ? t('installments_tag_general').replace('{total}', rep.cuotas) : `En cuotas (${rep.cuotas})`)}
                                                                            </span>
                                                                        )}

                                                                        {!(isExpanded) && (
                                                                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1, maxWidth: isMobile ? '120px' : '200px', paddingLeft: isMobile ? '0' : '4px', color: isMobile ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{rep.nota}</span>
                                                                        )}
                                                                    </div>
                                                                    {!isMobile && <div className="expense-type" style={{ color: 'var(--text-secondary)', fontSize: '13px', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: '12px', textAlign: 'center' }}>{rep.tipoPago}</div>}
                                                                    <div className="expense-amount" style={{ fontWeight: 600, color: rep.isLoanPayment ? '#22c55e' : 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                                                        <span className={`currency-pill cur-${(rep.moneda || 'ARS').toLowerCase()}`}>{rep.moneda || 'ARS'}</span>
                                                                        <span style={{ textAlign: 'right', whiteSpace: 'nowrap', color: rep.isLoanPayment ? '#22c55e' : 'inherit' }}>{rep.isLoanPayment ? '+' : ''}{formatCurrencyWithSymbol(formatAmt(Math.abs(originalTotal)), rep.moneda || 'ARS', !rep.isLoanPayment)}</span>
                                                                    </div>
                                                                </div>

                                                                {isExpanded && (
                                                                    <div style={{ paddingLeft: isMobile ? '12px' : '0px', background: 'rgba(0,0,0,0.15)', paddingBottom: '8px' }}>
                                                                        {isMobile ? (
                                                                            rep.nota && (
                                                                                <div style={{ padding: '12px 12px 4px 12px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'normal', wordBreak: 'break-word', display: 'flex' }}>
                                                                                    <span style={{ flex: 1 }}>{rep.nota}</span>
                                                                                </div>
                                                                            )
                                                                        ) : (
                                                                            rep.nota && (
                                                                                <div style={{ padding: '12px 12px 12px 16px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '8px', marginLeft: '124px', color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'normal', wordBreak: 'break-word', display: 'flex' }}>
                                                                                    <span style={{ flex: 1 }}>{rep.nota}</span>
                                                                                </div>
                                                                            )
                                                                        )}
                                                                        {group.sort((a, b) => a.installment.current - b.installment.current).map(exp => {
                                                                            const isUncharged = exp.date.substring(0, 7) > currentMonthStr;
                                                                            return (
                                                                                <div key={exp.id} style={{
                                                                                    display: 'grid', gridTemplateColumns: isMobile ? '45px 1fr 115px' : '68px 1fr 100px 130px',
                                                                                    gap: isMobile ? '8px 12px' : '16px', padding: isMobile ? '8px 12px' : '8px 16px', marginLeft: isMobile ? '0' : '32px', alignItems: 'center', borderBottom: '1px dashed rgba(255,255,255,0.05)'
                                                                                }}>
                                                                                    <div className="expense-date" style={{ color: 'var(--text-secondary)', fontSize: '11px', opacity: 0.7 }}>{formatDate(exp.date, { day: '2-digit', month: '2-digit' })}</div>
                                                                                    <div className="expense-note" style={{ flex: 1, fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                        <span className="installment-pill" style={{ marginLeft: 0 }}>
                                                                                            {`(${exp.installment.current}/${exp.installment.total})`}
                                                                                        </span>
                                                                                        {!isMobile && (
                                                                                            <span style={{ fontSize: '10px', color: isUncharged ? '#10b981' : 'var(--text-tertiary, rgba(255,255,255,0.4))', fontStyle: 'italic', fontWeight: 600 }}>
                                                                                                {isUncharged ? t('pending_expense') || 'Pendiente' : t('effectuated_expense') || 'Efectuado'}
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    {!isMobile && <div className="expense-type" style={{ visibility: 'hidden' }}></div>}
                                                                                    <div className="expense-amount" style={{ fontWeight: 500, color: exp.isLoanPayment ? '#22c55e' : (isUncharged ? '#10b981' : 'var(--text-secondary)'), display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                                                                        <span className={`currency-pill cur-${(exp.moneda || 'ARS').toLowerCase()}`} style={{ fontSize: '9px', opacity: 0.5, padding: '1px 3px' }}>{exp.moneda || 'ARS'}</span>
                                                                                        <span style={{ textAlign: 'right', whiteSpace: 'nowrap', color: exp.isLoanPayment ? '#22c55e' : 'inherit' }}>{exp.isLoanPayment ? '+' : ''}{formatCurrencyWithSymbol(formatAmt(Math.abs(exp.montoTotal)), exp.moneda || 'ARS', !exp.isLoanPayment)}</span>
                                                                                    </div>
                                                                                </div>
                                                                            )
                                                                        })}

                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: isMobile ? '8px 12px 0 12px' : '16px 16px 8px 16px', marginTop: '4px' }}>
                                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '8px' }}>
                                                                                <div style={{ color: 'var(--text-tertiary, rgba(255,255,255,0.4))', fontSize: '12px', fontWeight: 500 }}>
                                                                                    {(() => {
                                                                                        const expTime = rep.createdAt ? new Date(rep.createdAt.seconds * 1000) : (rep.timestamp ? new Date(rep.timestamp.seconds * 1000) : null);
                                                                                        return expTime ? expTime.toLocaleTimeString(language === 'en' ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
                                                                                    })()}
                                                                                </div>
                                                                                {hasValidLocation(rep.location) && (
                                                                                    <LocationPin lat={rep.location.lat ?? rep.location.latitude} lng={rep.location.lng ?? rep.location.longitude} />
                                                                                )}
                                                                            </div>
                                                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                                                {!rep.isLoan && !rep.isLoanPayment && (
                                                                                    <button onClick={(e) => handleEdit(rep, e)} className="btn-icon" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', padding: isMobile ? '8px' : '4px 8px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-primary)', whiteSpace: 'nowrap', width: 'auto', height: 'auto', minHeight: '34px' }}>
                                                                                        <Edit2 size={isMobile ? 16 : 14} /> {!isMobile && t('edit')}
                                                                                    </button>
                                                                                )}
                                                                                {!rep.isLoanPayment && (
                                                                                    <button onClick={(e) => handleDelete(rep, e)} className="btn-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: isMobile ? '8px' : '4px 8px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#ef4444', whiteSpace: 'nowrap', width: 'auto', height: 'auto', minHeight: '34px' }}>
                                                                                        <Trash2 size={isMobile ? 16 : 14} /> {!isMobile && t('delete_expense')}
                                                                                    </button>
                                                                                )}
                                                                            </div>

                                                                            {isMobile && (
                                                                                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', borderLeft: '1px solid var(--border-light)', paddingLeft: '16px' }}>
                                                                                    {rep.gastoCompartido === 'Yes' && rep.montoTotalTicket && (
                                                                                        <span className="shared-pill" style={{ margin: 0 }}>
                                                                                            {t('sharedTag').replace('{amount}', formatCurrencyWithSymbol(formatAmt(rep.montoTotalTicket), rep.moneda || 'ARS'))}
                                                                                        </span>
                                                                                    )}
                                                                                    <span className="installment-pill" style={{ margin: 0 }}>
                                                                                        {t('installments_tag_general') ? t('installments_tag_general').replace('{total}', rep.cuotas) : `En cuotas (${rep.cuotas})`}
                                                                                    </span>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    });
                                                })()}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* MODALS */}
            {
                editingExpense && createPortal(
                    <EditExpenseModal
                        userId={userId}
                        expense={editingExpense}
                        onClose={() => setEditingExpense(null)}
                        collectionPath={editingExpense.walletId ? 'walletExpenses' : 'expenses'}
                    />,
                    document.body
                )
            }

            {
                subscriptionToDelete && createPortal(
                    <DeleteSubscriptionModal
                        expense={subscriptionToDelete}
                        onClose={() => setSubscriptionToDelete(null)}
                        onCancelFuture={executeCancelFuture}
                        onDeleteEntirely={executeDeleteEntirely}
                        onDeleteSingle={executeDeleteSingle}
                    />,
                    document.body
                )
            }

            {expenseToDelete && createPortal(
                <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onPointerDown={() => setExpenseToDelete(null)}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }} onPointerDown={(e) => e.stopPropagation()}>
                        <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                            <Trash2 size={42} />
                        </div>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem' }}>{t('delete_expense_title') || '¿Eliminar gasto?'}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
                            <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
                            <span>{expenseToDelete.cuotas > 1 ? (t('delete_installment_warning') || 'Eliminar el evento borra sus cuotas conectadas.') : (t('delete_confirmation') || '¿Estás seguro de que quieres borrar este gasto?')}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                className="btn-secondary"
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600 }}
                                onClick={() => setExpenseToDelete(null)}
                                disabled={isDeleting}
                            >
                                {t('cancel')}
                            </button>
                            <button
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: '#ef4444', color: 'white', border: 'none', cursor: isDeleting ? 'not-allowed' : 'pointer', opacity: isDeleting ? 0.7 : 1 }}
                                onClick={confirmDeleteExpense}
                                disabled={isDeleting}
                            >
                                {isDeleting ? (t('loading') || 'Borrando...') : (t('delete') || 'Eliminar')}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div >
    );
};

export default ActivityView;
