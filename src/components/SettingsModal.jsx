import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { onSnapshot, updateDoc, doc, collection, query, where, limit, getDocs } from 'firebase/firestore';
import EmojiPicker from 'emoji-picker-react';
import { getCategoriesQuery, addCategory, deleteCategory, updateCategory } from '../services/categoryService';
import { getCurrenciesQuery, addCurrency, deleteCurrency } from '../services/currencyService';
import { getPaymentTypesQuery, addPaymentType, deletePaymentType, updatePaymentType } from '../services/paymentService';
import { getWalletsQuery, addWallet, updateWallet, deleteWallet } from '../services/walletService';
import { WORLD_CURRENCIES } from '../utils/currencies';
import { auth, db } from '../firebase';
import './SettingsModal.css';
import { useLanguage } from '../contexts/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { LayoutGrid, AlertCircle } from 'lucide-react';

const WALLET_COLORS = [
    '#22c55e', // Green
    '#3b82f6', // Blue
    '#8b5cf6', // Purple
    '#f59e0b', // Orange
    '#ef4444', // Red
    '#06b6d4', // Cyan
    '#ec4899', // Pink
    '#64748b', // Slate
];

export default function SettingsModal({ userId, onClose }) {
    const { t, language } = useLanguage();
    const isMobile = useIsMobile();
    const [activeTab, setActiveTab] = useState('categories'); // categories, currencies, payments
    const [toast, setToast] = useState(null);
    const [error, setError] = useState(null);
    const [deletingIds, setDeletingIds] = useState(new Set());

    // Tab 1: Categories State
    const [categories, setCategories] = useState([]);
    const [catName, setCatName] = useState('');
    const [catIcon, setCatIcon] = useState('📌');
    const [showPicker, setShowPicker] = useState(false);
    const [catLoading, setCatLoading] = useState(true);
    const pickerRef = useRef(null);

    // Category Edit State
    const [editingCategoryId, setEditingCategoryId] = useState(null);
    const [editCatName, setEditCatName] = useState('');
    const [editCatIcon, setEditCatIcon] = useState('');
    const [showEditPicker, setShowEditPicker] = useState(false);
    const editPickerRef = useRef(null);
    const colorPickerRef = useRef(null); // Added colorPickerRef here

    // Tab 2: Currencies State
    const [currencies, setCurrencies] = useState([]);
    const [currSearch, setCurrSearch] = useState('');
    const [currLoading, setCurrLoading] = useState(true);
    const availableCurrenciesRef = useRef(null);
    const wasSearchEmpty = useRef(true);

    useEffect(() => {
        const isNowEmpty = currSearch.trim() === '';
        if (wasSearchEmpty.current && !isNowEmpty && availableCurrenciesRef.current) {
            setTimeout(() => {
                availableCurrenciesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 50);
        }
        wasSearchEmpty.current = isNowEmpty;
    }, [currSearch]);

    // Tab 3: Payment Types State
    const [paymentTypes, setPaymentTypes] = useState([]);
    const [payName, setPayName] = useState('');
    const [payLoading, setPayLoading] = useState(true);

    // Payment Edit State
    const [editingPaymentId, setEditingPaymentId] = useState(null);
    const [editPayName, setEditPayName] = useState('');

    // Tab 4: Wallets State
    const [userProfile, setUserProfile] = useState(null);
    const [wallets, setWallets] = useState([]);
    const [walletName, setWalletName] = useState('');
    const [walletColor, setWalletColor] = useState(WALLET_COLORS[1]); // Default to blue for new ones
    const [walletLoading, setWalletLoading] = useState(true);

    // Wallet Edit State
    const [editingWalletId, setEditingWalletId] = useState(null);
    const [editWalletName, setEditWalletName] = useState('');
    const [editWalletColor, setEditWalletColor] = useState('');
    const [walletToDelete, setWalletToDelete] = useState(null);
    const [paymentToDelete, setPaymentToDelete] = useState(null);
    const [categoryToDelete, setCategoryToDelete] = useState(null);
    const [editingPersonalWallet, setEditingPersonalWallet] = useState(false);
    const [editPersonalName, setEditPersonalName] = useState('');
    const [editPersonalColor, setEditPersonalColor] = useState('');
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showColorPickerPersonal, setShowColorPickerPersonal] = useState(false);
    const [showColorPickerEdit, setShowColorPickerEdit] = useState(false);

    // General Submitting State
    const [adding, setAdding] = useState(false);
    const [isBulkUpdating, setIsBulkUpdating] = useState(false);

    // Setup outside click for Emoji Pickers
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) {
                setShowPicker(false);
            }
            if (editPickerRef.current && !editPickerRef.current.contains(event.target)) {
                setShowEditPicker(false);
            }
            if (colorPickerRef.current && !colorPickerRef.current.contains(event.target)) {
                setShowColorPicker(false);
                setShowColorPickerPersonal(false);
                setShowColorPickerEdit(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Fetch Categories
    useEffect(() => {
        if (!userId) return;
        const unsubscribe = onSnapshot(getCategoriesQuery(userId), (snapshot) => {
            let cats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            cats.sort((a, b) => {
                const countDiff = (b.usageCount || 0) - (a.usageCount || 0);
                if (countDiff !== 0) return countDiff;
                const aTime = a.createdAt?.toMillis() || Date.now();
                const bTime = b.createdAt?.toMillis() || Date.now();
                return aTime - bTime;
            });
            setCategories(cats);
            setCatLoading(false);
        }, (err) => {
            console.error(err);
            setCatLoading(false);
        });
        return () => unsubscribe();
    }, [userId]);

    // Fetch Currencies
    useEffect(() => {
        if (!userId) return;
        const unsubscribe = onSnapshot(getCurrenciesQuery(userId), (snapshot) => {
            let currs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            currs.sort((a, b) => {
                const countDiff = (b.usageCount || 0) - (a.usageCount || 0);
                if (countDiff !== 0) return countDiff;
                const aTime = a.createdAt?.toMillis() || Date.now();
                const bTime = b.createdAt?.toMillis() || Date.now();
                return aTime - bTime;
            });
            setCurrencies(currs);
            setCurrLoading(false);
        }, (err) => {
            console.error(err);
            setCurrLoading(false);
        });
        return () => unsubscribe();
    }, [userId]);

    // Fetch Payment Types
    useEffect(() => {
        if (!userId) return;
        
        // Fetch User Profile for Personal Wallet settings
        const userRef = doc(db, 'users', userId);
        const unsubscribeUser = onSnapshot(userRef, (docSnap) => {
            if (docSnap.exists()) {
                setUserProfile(docSnap.data());
            }
        });

        const unsubscribe = onSnapshot(getPaymentTypesQuery(userId), (snapshot) => {
            let pts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            pts.sort((a, b) => {
                const countDiff = (b.usageCount || 0) - (a.usageCount || 0);
                if (countDiff !== 0) return countDiff;
                const aTime = a.createdAt?.toMillis() || Date.now();
                const bTime = b.createdAt?.toMillis() || Date.now();
                return aTime - bTime;
            });
            setPaymentTypes(pts);
            setPayLoading(false);
        }, (err) => {
            console.error(err);
            setPayLoading(false);
        });
        return () => {
            unsubscribe();
            unsubscribeUser();
        };
    }, [userId]);

    // Fetch Wallets
    useEffect(() => {
        if (!userId) return;
        const unsubscribe = onSnapshot(getWalletsQuery(userId), (snapshot) => {
            let ws = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            ws.sort((a, b) => {
                return (a.order || 0) - (b.order || 0);
            });
            setWallets(ws);
            setWalletLoading(false);
        }, (err) => {
            console.error(err);
            setWalletLoading(false);
        });
        return () => unsubscribe();
    }, [userId]);

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(null), 3000);
    };

    // --- Category Handlers ---
    const handleAddCategory = async (e) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline_add_category'));
        const nameVal = catName.trim();
        const iconVal = catIcon.trim();

        if (!nameVal || !iconVal) return setError(t('error_name_icon_required'));
        if (categories.some(c => c.name.toLowerCase() === nameVal.toLowerCase())) {
            return setError(t('error_category_exists', { name: nameVal }));
        }
        if (categories.some(c => c.icon === iconVal)) {
            return setError(t('error_emoji_used'));
        }

        setAdding(true);
        try {
            await addCategory(nameVal, iconVal, userId);
            setCatName('');
            setCatIcon('📌');
            showToast(t('toast_category_added'));
        } catch {
            setError(t('error_add_category_failed'));
        } finally {
            setAdding(false);
        }
    };

    const handleEditCategory = async (e, id, oldName) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline_add_category'));

        const newName = editCatName.trim();
        const newIcon = editCatIcon.trim();

        if (!newName || !newIcon) return setError(t('error_name_icon_required'));

        // Block duplicates except self
        if (categories.some(c => c.id !== id && c.name.toLowerCase() === newName.toLowerCase())) {
            return setError(t('error_category_exists', { name: newName }));
        }
        if (categories.some(c => c.id !== id && c.icon === newIcon)) {
            return setError(t('error_emoji_used'));
        }

        setIsBulkUpdating(true);
        try {
            await updateCategory(id, newName, newIcon, oldName, userId);
            setEditingCategoryId(null);
            showToast("Category Updated!");
        } catch {
            setError("Failed to update category.");
        } finally {
            setIsBulkUpdating(false);
        }
    };

    const handleDeleteCategory = async (category) => {
        if (category.usageCount > 0) {
            showToast(t('category_delete_blocked'));
            return;
        }

        try {
            const walletQuery = query(
                collection(db, 'users', userId, 'walletExpenses'),
                where('categoria', '==', category.name),
                limit(1)
            );
            const walletSnap = await getDocs(walletQuery);
            if (!walletSnap.empty) {
                showToast(t('category_delete_blocked_wallet') || 'This category has transactions in additional accounts. Delete those transactions before removing the category.');
                return;
            }
        } catch (err) {
            console.error(err);
        }

        const id = category.id;
        if (!navigator.onLine) return setError(t('error_offline_delete_category'));
        setCategoryToDelete(category);
    };

    const confirmDeleteCategory = async () => {
        if (!categoryToDelete) return;
        const id = categoryToDelete.id;
        setCategoryToDelete(null);

        if (!navigator.onLine) return setError(t('error_offline_delete_category'));
        setDeletingIds(prev => new Set(prev).add(id));
        setTimeout(async () => {
            try {
                await deleteCategory(id, userId);
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
                showToast(t('toast_category_deleted'));
            } catch {
                setError(t('error_delete_category_failed'));
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
            }
        }, 300);
    };

    // --- Currency Handlers ---
    const handleAddCurrency = async (worldCurr) => {
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline_add_currency'));
        if (currencies.some(c => c.code === worldCurr.code)) {
            return setError(t('error_currency_active', { code: worldCurr.code }));
        }

        setAdding(true);
        try {
            await addCurrency({
                code: worldCurr.code,
                name: worldCurr.name,
                country: worldCurr.country,
                flag: worldCurr.flag || null,
                countryCode: worldCurr.countryCode || null
            }, userId);
            showToast(t('toast_currency_activated'));
        } catch {
            setError(t('error_add_currency_failed'));
        } finally {
            setAdding(false);
        }
    };

    const handleDeleteCurrency = async (id) => {
        if (!navigator.onLine) return setError(t('error_offline_remove_currency'));
        if (!window.confirm(t('confirm_remove_currency'))) return;
        setDeletingIds(prev => new Set(prev).add(id));
        setTimeout(async () => {
            try {
                await deleteCurrency(id, userId);
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
                showToast(t('toast_currency_removed'));
            } catch {
                setError(t('error_remove_currency_failed'));
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
            }
        }, 300);
    };

    // --- Payment Handlers ---
    const handleAddPayment = async (e) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline_add_payment'));
        const nameVal = payName.trim();

        if (!nameVal) return setError(t('error_name_required'));
        if (paymentTypes.some(p => p.name.toLowerCase() === nameVal.toLowerCase())) {
            return setError(t('error_payment_exists', { name: nameVal }));
        }

        setAdding(true);
        try {
            await addPaymentType(nameVal, userId);
            setPayName('');
            showToast(t('toast_payment_added'));
        } catch {
            setError(t('error_add_payment_failed'));
        } finally {
            setAdding(false);
        }
    };

    const handleEditPayment = async (e, id, oldName) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline_add_payment'));

        const newName = editPayName.trim();
        if (!newName) return setError(t('error_name_required'));

        // Block duplicate names except self
        if (paymentTypes.some(p => p.id !== id && p.name.toLowerCase() === newName.toLowerCase())) {
            return setError(t('error_payment_exists', { name: newName }));
        }

        setIsBulkUpdating(true);
        try {
            await updatePaymentType(id, newName, oldName, userId);
            setEditingPaymentId(null);
            showToast("Payment Updated!");
        } catch {
            setError("Failed to update payment type.");
        } finally {
            setIsBulkUpdating(false);
        }
    };

    const handleDeletePaymentClick = async (pt) => { // Made async
        if (pt.usageCount > 0) {
            showToast(t('payment_delete_blocked'));
            return;
        }

        try {
            const walletQuery = query(
                collection(db, 'users', userId, 'walletExpenses'),
                where('tipoPago', '==', pt.name),
                limit(1)
            );
            const walletSnap = await getDocs(walletQuery);
            if (!walletSnap.empty) {
                showToast(t('category_delete_blocked_wallet') || 'This payment method has transactions in additional accounts. Delete those transactions before removing it.');
                return;
            }
        } catch (err) {
            console.error(err);
        }

        setPaymentToDelete(pt);
    };

    const confirmDeletePayment = async () => {
        if (!paymentToDelete) return;
        const id = paymentToDelete.id;
        setPaymentToDelete(null);

        if (!navigator.onLine) return setError(t('error_offline_delete_payment'));
        setDeletingIds(prev => new Set(prev).add(id));
        setTimeout(async () => {
            try {
                await deletePaymentType(id, userId);
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
                showToast(t('toast_payment_deleted'));
            } catch {
                setError(t('error_delete_payment_failed'));
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
            }
        }, 300);
    };

    // --- Wallet Handlers ---
    const handleAddWallet = async (e) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline'));
        const nameVal = walletName.trim();

        if (!nameVal) return setError(t('error_name_required'));
        if (wallets.some(w => w.name.toLowerCase() === nameVal.toLowerCase()) || nameVal.toLowerCase() === (t('wallet_personal') || 'personal').toLowerCase()) {
            return setError(t('error_payment_exists', { name: nameVal }));
        }

        setAdding(true);
        try {
            await addWallet(nameVal, userId, wallets, walletColor);
            setWalletName('');
            setWalletColor(WALLET_COLORS[1]);
            showToast(t('toast_wallet_added'));
        } catch {
            setError(t('status_error'));
        } finally {
            setAdding(false);
        }
    };

    const handleEditWallet = async (e, id, oldName) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline'));

        const newName = editWalletName.trim();
        if (!newName) return setError(t('error_name_required'));

        // Block duplicate names except self
        if (wallets.some(w => w.id !== id && w.name.toLowerCase() === newName.toLowerCase()) || newName.toLowerCase() === (t('wallet_personal') || 'personal').toLowerCase()) {
            return setError(t('error_payment_exists', { name: newName }));
        }

        setIsBulkUpdating(true);
        try {
            await updateWallet(id, newName, oldName, userId, editWalletColor);
            setEditingWalletId(null);
            showToast(t('toast_wallet_updated'));
        } catch {
            setError(t('error_update_wallet_failed'));
        } finally {
            setIsBulkUpdating(false);
        }
    };

    const handleEditPersonalWallet = async (e) => {
        e.preventDefault();
        setError(null);
        if (!navigator.onLine) return setError(t('error_offline'));

        const newName = editPersonalName.trim();
        if (!newName) return setError(t('error_name_required'));

        // Block duplicate names except self (in other wallets)
        if (wallets.some(w => w.name.toLowerCase() === newName.toLowerCase())) {
            return setError(t('error_payment_exists', { name: newName }));
        }

        setIsBulkUpdating(true);
        try {
            const userRef = doc(db, 'users', userId);
            await updateDoc(userRef, { 
                personalWalletName: newName,
                personalWalletColor: editPersonalColor
            });
            setEditingPersonalWallet(false);
            showToast(t('toast_wallet_updated'));
        } catch {
            setError(t('status_error'));
        } finally {
            setIsBulkUpdating(false);
        }
    };

    const handleDeleteWalletClick = (w) => {
        setWalletToDelete(w);
    };

    const confirmDeleteWallet = async () => {
        if (!walletToDelete) return;
        if (!navigator.onLine) {
            setWalletToDelete(null);
            return setError(t('error_offline'));
        }
        
        const id = walletToDelete.id;
        setDeletingIds(prev => new Set(prev).add(id));
        setWalletToDelete(null);
        
        setTimeout(async () => {
            try {
                await deleteWallet(id, userId);
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
                showToast(t('toast_wallet_deleted'));
            } catch {
                setError(t('error_delete_wallet_failed'));
                setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
            }
        }, 300);
    };

    // Data prep for currencies
    const searchLower = currSearch.toLowerCase();
    const availableCurrencies = WORLD_CURRENCIES.filter(wc =>
        !currencies.some(ac => ac.code === wc.code) &&
        (wc.name.toLowerCase().includes(searchLower) ||
            wc.country.toLowerCase().includes(searchLower) ||
            (wc.nameEs && wc.nameEs.toLowerCase().includes(searchLower)) ||
            (wc.countryEs && wc.countryEs.toLowerCase().includes(searchLower)) ||
            wc.code.toLowerCase().includes(searchLower))
    );
    const isEs = language?.startsWith('es');
    return createPortal(
        <div className="modal-overlay pop-in settings-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-content glass-panel">
                <button className="close-btn" onClick={onClose} disabled={adding || isBulkUpdating}>✖</button>

                <h2>{activeTab === 'categories' ? t('settings_tab_categories') : activeTab === 'currencies' ? t('settings_tab_currencies') : activeTab === 'payments' ? t('settings_tab_payment') : t('settings_wallets') || 'Cuentas'}</h2>

                {toast && <div className="settings-alert-toast settings-alert-success">{toast}</div>}

                <div className="tabs-header" style={{ overflowX: 'auto', whiteSpace: 'nowrap' }}>
                    <button className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`} onClick={() => { setActiveTab('categories'); setError(null) }}>{isMobile ? '📁' : t('settings_tab_categories')}</button>
                    <button className={`tab-btn ${activeTab === 'currencies' ? 'active' : ''}`} onClick={() => { setActiveTab('currencies'); setError(null) }}>{isMobile ? '💵' : t('settings_tab_currencies')}</button>
                    <button className={`tab-btn ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => { setActiveTab('payments'); setError(null) }}>{isMobile ? '💳' : t('settings_tab_payment')}</button>
                    <button className={`tab-btn ${activeTab === 'wallets' ? 'active' : ''}`} onClick={() => { setActiveTab('wallets'); setError(null) }}>{isMobile ? '👤' : (t('settings_wallets') || 'Cuentas')}</button>
                </div>

                {error && <div className="settings-alert-toast settings-alert-error">{error}</div>}

                <div className="tabs-content-viewport">
                    <div className={`tabs-slide-container tab-${activeTab}`} style={{ width: '400%' }}>
                        {/* --- TAB 1: CATEGORIES --- */}
                        <div className="tab-pane">
                            {/* Create Mode */}
                            {!editingCategoryId ? (
                                <form onSubmit={handleAddCategory} className="add-form">
                                    <div className="icon-picker-container" ref={pickerRef}>
                                        <button type="button" className="icon-input-btn" onClick={() => setShowPicker(!showPicker)} title="Choose Emoji">
                                            {catIcon}
                                        </button>
                                        {showPicker && (
                                            <div className="picker-flyout">
                                                <EmojiPicker onEmojiClick={(ed) => { setCatIcon(ed.emoji); setShowPicker(false); }} theme="dark" />
                                            </div>
                                        )}
                                    </div>
                                    <input type="text" value={catName} onChange={e => setCatName(e.target.value)} placeholder={t('settings_cat_new_placeholder')} className="name-input" required
                                        onInvalid={e => e.target.setCustomValidity(t('error_required_field'))}
                                        onInput={e => e.target.setCustomValidity('')} />
                                    <button type="submit" disabled={adding} className="add-btn" title={t('settings_cat_add_btn')}>{adding ? '...' : '➕'}</button>
                                </form>
                            ) : null}

                            <div className="list-container">
                                {catLoading ? <p className="loading-text">{t('loading')}</p> : categories.map(cat => (
                                    <div key={cat.id} className={`list-item pop-in ${deletingIds.has(cat.id) ? 'slide-out' : ''}`} style={editingCategoryId === cat.id ? { flexDirection: 'column', alignItems: 'stretch', zIndex: 10 } : {}}>

                                        {editingCategoryId === cat.id ? (
                                            <form className="edit-mode-container" onSubmit={(e) => handleEditCategory(e, cat.id, cat.name)}>
                                                <div className="edit-inputs">
                                                    <div className="icon-picker-container" ref={editPickerRef}>
                                                        <button type="button" className="icon-input-btn" style={{ height: '40px' }} onClick={() => setShowEditPicker(!showEditPicker)}>
                                                            {editCatIcon}
                                                        </button>
                                                        {showEditPicker && (
                                                            <div className="picker-flyout">
                                                                <EmojiPicker onEmojiClick={(ed) => { setEditCatIcon(ed.emoji); setShowEditPicker(false); }} theme="dark" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <input type="text" value={editCatName} onChange={e => setEditCatName(e.target.value)} className="edit-input" autoFocus required />
                                                </div>

                                                <div className="edit-actions">
                                                    <button type="submit" disabled={isBulkUpdating} className="btn-confirm-edit">
                                                        {isBulkUpdating ? t('loading') : t('confirm_btn')}
                                                    </button>
                                                    <button type="button" onClick={() => setEditingCategoryId(null)} className="btn-cancel-edit" disabled={isBulkUpdating}>
                                                        {t('cancel')}
                                                    </button>
                                                </div>
                                            </form>
                                        ) : (
                                            <>
                                                <span className="item-icon">{cat.icon}</span>
                                                <span className="item-name">{cat.name}</span>
                                                <button className="action-btn" onClick={() => { setEditingCategoryId(cat.id); setEditCatName(cat.name); setEditCatIcon(cat.icon); setShowEditPicker(false); setError(null); }}>✏️</button>
                                                <button className="action-btn" onClick={() => handleDeleteCategory(cat)}>🗑️</button>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* --- TAB 2: CURRENCIES --- */}
                        <div className="tab-pane">
                            <div className="search-form-sim">
                                <input type="text" className="search-input" style={{ marginBottom: 0 }} placeholder={t('settings_curr_search_placeholder')} value={currSearch} onChange={e => setCurrSearch(e.target.value)} />
                            </div>
                            <div className="list-container">
                                {currLoading ? <p className="loading-text">{t('loading')}</p> : (
                                    <>
                                        {currencies.length > 0 && <div className="section-title">{t('settings_active_in_menu')}</div>}
                                        {currencies.map(curr => {
                                            const master = WORLD_CURRENCIES.find(w => w.code === curr.code);
                                            const flagNode = master && master.countryCode ?
                                                <img src={`https://flagcdn.com/w40/${master.countryCode}.png`} width="24" alt="flag" style={{ borderRadius: '2px' }} /> :
                                                curr.flag;

                                            const dispName = master ? (isEs && master.countryEs ? master.countryEs : master.country) : curr.name;

                                            return (
                                                <div key={curr.id} className={`list-item pop-in ${deletingIds.has(curr.id) ? 'slide-out' : ''}`}>
                                                    <span className="item-icon" style={{ display: 'flex', alignItems: 'center' }}>{flagNode}</span>
                                                    <span className="item-name">{curr.code} <span className="item-subtext">({dispName})</span></span>
                                                    <button className="action-btn" onClick={() => handleDeleteCurrency(curr.id)}>🗑️</button>
                                                </div>
                                            );
                                        })}

                                        <div className="section-title" ref={availableCurrenciesRef} style={{ scrollMarginTop: '16px' }}>{t('settings_available_to_add')}</div>
                                        {availableCurrencies.map(curr => {
                                            const dispCountry = isEs && curr.countryEs ? curr.countryEs : curr.country;
                                            return (
                                                <div key={curr.code} className="list-item">
                                                    <span className="item-icon" style={{ display: 'flex', alignItems: 'center' }}>
                                                        <img src={`https://flagcdn.com/w40/${curr.countryCode}.png`} width="24" alt="flag" style={{ borderRadius: '2px' }} />
                                                    </span>
                                                    <span className="item-name">{curr.code} <span className="item-subtext">({dispCountry})</span></span>
                                                    <button className="action-btn" style={{ opacity: 1, color: '#00e676' }} disabled={adding} onClick={() => handleAddCurrency(curr)}>➕</button>
                                                </div>
                                            )
                                        })}
                                        {availableCurrencies.length === 0 && <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>{t('settings_no_results')}</p>}
                                    </>
                                )}
                            </div>
                        </div>


                        {/* --- TAB 3: PAYMENTS --- */}
                        <div className="tab-pane">
                            {!editingPaymentId ? (
                                <form onSubmit={handleAddPayment} className="add-form">
                                    <input type="text" value={payName} onChange={e => setPayName(e.target.value)} placeholder={t('settings_pay_new_placeholder')} className="name-input" required
                                        onInvalid={e => e.target.setCustomValidity(t('error_required_field'))}
                                        onInput={e => e.target.setCustomValidity('')} />
                                    <button type="submit" disabled={adding} className="add-btn" title={t('settings_pay_add_btn')}>{adding ? '...' : '➕'}</button>
                                </form>
                            ) : null}

                            <div className="list-container">
                                {payLoading ? <p className="loading-text">{t('loading')}</p> : paymentTypes.map(pt => (
                                    <div key={pt.id} className={`list-item pop-in ${deletingIds.has(pt.id) ? 'slide-out' : ''}`} style={editingPaymentId === pt.id ? { flexDirection: 'column', alignItems: 'stretch', zIndex: 10 } : {}}>
                                        {editingPaymentId === pt.id ? (
                                            <form className="edit-mode-container" onSubmit={(e) => handleEditPayment(e, pt.id, pt.name)}>
                                                <div className="edit-inputs">
                                                    <input type="text" value={editPayName} onChange={e => setEditPayName(e.target.value)} className="edit-input" autoFocus required />
                                                </div>

                                                <div className="edit-actions">
                                                    <button type="submit" disabled={isBulkUpdating} className="btn-confirm-edit">
                                                        {isBulkUpdating ? t('loading') : t('confirm_btn')}
                                                    </button>
                                                    <button type="button" onClick={() => setEditingPaymentId(null)} className="btn-cancel-edit" disabled={isBulkUpdating}>
                                                        {t('cancel')}
                                                    </button>
                                                </div>
                                            </form>
                                        ) : (
                                            <>
                                                <span className="item-name">{pt.name}</span>
                                                <button className="action-btn" onClick={() => { setEditingPaymentId(pt.id); setEditPayName(pt.name); setError(null); }}>✏️</button>
                                                <button className="action-btn" onClick={() => handleDeletePaymentClick(pt)}>🗑️</button>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* --- TAB 4: WALLETS --- */}
                        <div className="tab-pane">
                            {!editingWalletId ? (
                                <form onSubmit={handleAddWallet} className="add-form" style={{ flexDirection: 'column', alignItems: 'stretch', height: 'auto', marginBottom: '16px' }}>
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                        <div className="icon-picker-container" ref={colorPickerRef}>
                                            <button 
                                                type="button" 
                                                className="icon-input-btn" 
                                                onClick={() => setShowColorPicker(!showColorPicker)} 
                                                title="Choose Color"
                                                style={{ height: '48px' }}
                                            >
                                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: walletColor, border: '2px solid rgba(255,255,255,0.2)' }} />
                                                </div>
                                            </button>
                                            {showColorPicker && (
                                                <div className="picker-flyout" style={{ padding: '12px', background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', width: 'max-content' }}>
                                                    {WALLET_COLORS.map(color => (
                                                        <div
                                                            key={color}
                                                            onClick={() => { setWalletColor(color); setShowColorPicker(false); }}
                                                            style={{
                                                                width: '32px', height: '32px', borderRadius: '50%', background: color, cursor: 'pointer',
                                                                border: walletColor === color ? '2px solid white' : '2px solid transparent', flexShrink: 0
                                                            }}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <input type="text" value={walletName} onChange={e => setWalletName(e.target.value)} placeholder={t('wallet_add') || 'Nueva cuenta'} className="name-input" required
                                            onInvalid={e => e.target.setCustomValidity(t('error_required_field'))}
                                            onInput={e => e.target.setCustomValidity('')}
                                            style={{ flex: 1, margin: 0 }} />
                                        <button type="submit" disabled={adding} className="add-btn" title={t('wallet_add')} style={{ height: '48px' }}>{adding ? '...' : '➕'}</button>
                                    </div>
                                </form>
                            ) : null}

                            <div className="list-container">
                                {walletLoading ? <p className="loading-text">{t('loading')}</p> : (
                                    <>
                                        {/* Default Personal Wallet */}
                                        <div className="list-item" style={editingPersonalWallet ? { flexDirection: 'column', alignItems: 'stretch', zIndex: 10 } : {}}>
                                            {editingPersonalWallet ? (
                                                <form className="edit-mode-container" onSubmit={handleEditPersonalWallet}>
                                                    <div className="edit-inputs" style={{ marginBottom: '12px' }}>
                                                        <div className="icon-picker-container" ref={colorPickerRef}>
                                                            <button 
                                                                type="button" 
                                                                className="icon-input-btn" 
                                                                onClick={() => setShowColorPickerPersonal(!showColorPickerPersonal)} 
                                                                title="Choose Color"
                                                                style={{ height: '48px' }}
                                                            >
                                                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: editPersonalColor, border: '2px solid rgba(255,255,255,0.2)' }} />
                                                                </div>
                                                            </button>
                                                            {showColorPickerPersonal && (
                                                                <div className="picker-flyout" style={{ padding: '12px', background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', width: 'max-content' }}>
                                                                    {WALLET_COLORS.map(color => (
                                                                        <div
                                                                            key={color}
                                                                            onClick={() => { setEditPersonalColor(color); setShowColorPickerPersonal(false); }}
                                                                            style={{
                                                                                width: '32px', height: '32px', borderRadius: '50%', background: color, cursor: 'pointer',
                                                                                border: editPersonalColor === color ? '2px solid white' : '2px solid transparent', flexShrink: 0
                                                                            }}
                                                                        />
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <input type="text" value={editPersonalName} onChange={e => setEditPersonalName(e.target.value)} className="edit-input" autoFocus required />
                                                    </div>
                                                    
                                                    <div className="edit-actions">
                                                        <button type="submit" disabled={isBulkUpdating} className="btn-confirm-edit">
                                                            {isBulkUpdating ? t('loading') : t('confirm_btn')}
                                                        </button>
                                                        <button type="button" onClick={() => setEditingPersonalWallet(false)} className="btn-cancel-edit" disabled={isBulkUpdating}>
                                                            {t('cancel')}
                                                        </button>
                                                    </div>
                                                </form>
                                            ) : (
                                                <>
                                                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: userProfile?.personalWalletColor || '#22c55e', margin: '0 8px 0 4px', flexShrink: 0 }} />
                                                    <span className="item-name">{userProfile?.personalWalletName || t('wallet_personal') || 'Personal'}</span>
                                                    <span className="item-subtext" style={{ paddingRight: '8px' }}>{t('wallet_default')}</span>
                                                    <button className="action-btn" onClick={() => { 
                                                        setEditingPersonalWallet(true); 
                                                        setEditPersonalName(userProfile?.personalWalletName || t('wallet_personal') || 'Personal'); 
                                                        setEditPersonalColor(userProfile?.personalWalletColor || '#22c55e'); 
                                                        setError(null); 
                                                    }}>✏️</button>
                                                </>
                                            )}
                                        </div>

                                        {/* Additional Wallets */}
                                        {wallets.map(w => (
                                            <div key={w.id} className={`list-item pop-in ${deletingIds.has(w.id) ? 'slide-out' : ''}`} style={editingWalletId === w.id ? { flexDirection: 'column', alignItems: 'stretch', zIndex: 10 } : {}}>
                                                {editingWalletId === w.id ? (
                                                    <form className="edit-mode-container" onSubmit={(e) => handleEditWallet(e, w.id, w.name)}>
                                                        <div className="edit-inputs" style={{ marginBottom: '12px' }}>
                                                            <div className="icon-picker-container" ref={colorPickerRef}>
                                                                <button 
                                                                    type="button" 
                                                                    className="icon-input-btn" 
                                                                    onClick={() => setShowColorPickerEdit(!showColorPickerEdit)} 
                                                                    title="Choose Color"
                                                                    style={{ height: '48px' }}
                                                                >
                                                                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: editWalletColor, border: '2px solid rgba(255,255,255,0.2)' }} />
                                                                    </div>
                                                                </button>
                                                                {showColorPickerEdit && (
                                                                    <div className="picker-flyout" style={{ padding: '12px', background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', width: 'max-content' }}>
                                                                        {WALLET_COLORS.map(color => (
                                                                            <div
                                                                                key={color}
                                                                                onClick={() => { setEditWalletColor(color); setShowColorPickerEdit(false); }}
                                                                                style={{
                                                                                    width: '32px', height: '32px', borderRadius: '50%', background: color, cursor: 'pointer',
                                                                                    border: editWalletColor === color ? '2px solid white' : '2px solid transparent', flexShrink: 0
                                                                                }}
                                                                        />
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                            <input type="text" value={editWalletName} onChange={e => setEditWalletName(e.target.value)} className="edit-input" autoFocus required />
                                                        </div>

                                                        <div className="edit-actions">
                                                            <button type="submit" disabled={isBulkUpdating} className="btn-confirm-edit">
                                                                {isBulkUpdating ? t('loading') : t('confirm_btn')}
                                                            </button>
                                                            <button type="button" onClick={() => setEditingWalletId(null)} className="btn-cancel-edit" disabled={isBulkUpdating}>
                                                                {t('cancel')}
                                                            </button>
                                                        </div>
                                                    </form>
                                                ) : (
                                                    <>
                                                        <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: w.color || '#a78bfa', margin: '0 8px 0 4px', flexShrink: 0 }} />
                                                        <span className="item-name">{w.name}</span>
                                                        <button className="action-btn" onClick={() => { setEditingWalletId(w.id); setEditWalletName(w.name); setEditWalletColor(w.color || '#a78bfa'); setError(null); }}>✏️</button>
                                                        <button className="action-btn" onClick={() => handleDeleteWalletClick(w)}>🗑️</button>
                                                    </>
                                                )}
                                            </div>
                                        ))}

                                        {/* Empty State Explanation */}
                                        {wallets.length === 0 && (
                                            <div style={{
                                                marginTop: '24px',
                                                padding: '16px',
                                                background: 'rgba(59, 130, 246, 0.1)',
                                                border: '1px solid rgba(59, 130, 246, 0.2)',
                                                borderRadius: '12px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '8px'
                                            }}>
                                                <h4 style={{ margin: 0, color: '#60a5fa', fontSize: '0.95rem', fontWeight: 600 }}>{t('settings_wallets_empty_title')}</h4>
                                                <p style={{ margin: 0, color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem', lineHeight: '1.5' }}>
                                                    {t('settings_wallets_empty_desc')}
                                                </p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>

                    </div>
                </div>

            </div>
            
            {walletToDelete && (
                <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }}>
                        <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                            <AlertCircle size={42} />
                        </div>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem', color: 'white', fontWeight: 700 }}>¿Eliminar Cuenta?</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
                            <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                            <span>
                                ¿Estás seguro de que quieres borrar la cuenta <strong>{walletToDelete.name}</strong>? Se borrará del historial junto a TODOS los gastos asociados a ella. Esta acción no se puede deshacer.
                            </span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                className="btn-secondary"
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: 'rgba(255,255,255,0.08)', color: 'white', border: 'none', cursor: 'pointer' }}
                                onClick={() => setWalletToDelete(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: '#ef4444', color: 'white', border: 'none', cursor: 'pointer', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)' }}
                                onClick={confirmDeleteWallet}
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {categoryToDelete && (
                <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }}>
                        <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                            <AlertCircle size={42} />
                        </div>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem', color: 'white', fontWeight: 700 }}>¿Eliminar Categoría?</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
                            <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                            <span>
                                ¿Estás seguro de que quieres borrar la categoría <strong>{categoryToDelete.name}</strong>? Esta acción no se puede deshacer.
                            </span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                className="btn-secondary"
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: 'rgba(255,255,255,0.08)', color: 'white', border: 'none', cursor: 'pointer' }}
                                onClick={() => setCategoryToDelete(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: '#ef4444', color: 'white', border: 'none', cursor: 'pointer', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)' }}
                                onClick={confirmDeleteCategory}
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {paymentToDelete && (
                <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }}>
                        <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                            <AlertCircle size={42} />
                        </div>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem', color: 'white', fontWeight: 700 }}>¿Eliminar Medio de Pago?</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
                            <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                            <span>
                                ¿Estás seguro de que quieres borrar el medio de pago <strong>{paymentToDelete.name}</strong>? Esta acción no se puede deshacer.
                            </span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                className="btn-secondary"
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: 'rgba(255,255,255,0.08)', color: 'white', border: 'none', cursor: 'pointer' }}
                                onClick={() => setPaymentToDelete(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', fontWeight: 600, background: '#ef4444', color: 'white', border: 'none', cursor: 'pointer', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)' }}
                                onClick={confirmDeletePayment}
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>,
        document.body
    );
}
