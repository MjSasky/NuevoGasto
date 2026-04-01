import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { getCurrenciesQuery, DEFAULT_CURRENCIES } from '../services/currencyService';
import { WORLD_CURRENCIES } from '../utils/currencies';
import { auth } from '../firebase';
import './CategorySelect.css'; // Reusing the same select styles
import { useLanguage } from '../contexts/LanguageContext';

export default function CurrencySelect({ userId, id, name, value, onChange, minimal = false }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [currencies, setCurrencies] = useState([]);
    const [loading, setLoading] = useState(true);
    const containerRef = useRef(null);

    // Keep refs to avoid stale closures in onSnapshot
    const valueRef = useRef(value);
    const onChangeRef = useRef(onChange);

    useEffect(() => {
        valueRef.current = value;
        onChangeRef.current = onChange;
    }, [value, onChange]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setLoading(prev => {
                if (prev) {
                    setCurrencies(currentCurrs => currentCurrs.length === 0 ? DEFAULT_CURRENCIES : currentCurrs);
                    return false;
                }
                return prev;
            });
        }, 800);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!userId) {
            setLoading(false);
            return;
        }

        const unsubscribeSnapshot = onSnapshot(getCurrenciesQuery(userId), (snapshot) => {
            let currs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            currs.sort((a, b) => {
                const countDiff = (b.usageCount || 0) - (a.usageCount || 0);
                if (countDiff !== 0) return countDiff;
                const timeA = a.createdAt?.toMillis() || 0;
                const timeB = b.createdAt?.toMillis() || 0;
                return timeA - timeB;
            });

            setCurrencies(currs);
            setLoading(false);

            if (currs.length > 0) {
                const currentVal = valueRef.current;
                const exists = currs.some(c => c.code === currentVal);
                if (!exists || !currentVal) {
                    onChangeRef.current({
                        target: {
                            name,
                            value: currs[0].code
                        }
                    });
                }
            }
        }, (error) => {
            console.error("Error fetching currencies for select:", error);
            setLoading(false);
        });

        return () => unsubscribeSnapshot();
    }, [userId]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                if (!event.target.closest('.custom-select-options')) {
                    setIsOpen(false);
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const [dropdownStyle, setDropdownStyle] = useState({});

    useEffect(() => {
        if (isOpen && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            // Since this has align-right styling often, we should set the left appropriately or auto.
            // But with width fixed to dropdown, it doesn't matter much.
            setDropdownStyle({
                position: 'fixed',
                top: rect.bottom + 8,
                left: minimal ? 'auto' : rect.left,
                right: minimal ? (window.innerWidth - rect.right) : 'auto',
                width: minimal ? 'max-content' : rect.width, // Let it be wide on minimal
                minWidth: '200px', // So text doesn't clash
                maxWidth: '85vw',
                zIndex: 99999
            });
        }
    }, [isOpen, minimal]);

    useEffect(() => {
        const handleScroll = (e) => {
            if (isOpen && !e.target.closest('.custom-select-options')) {
                setIsOpen(false);
            }
        };
        window.addEventListener('scroll', handleScroll, true);
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [isOpen]);

    const handleSelect = (currencyCode) => {
        onChange({
            target: {
                name,
                value: currencyCode
            }
        });
        setIsOpen(false);
    };

    const selectedCurr = currencies.find(c => c.code === value) || DEFAULT_CURRENCIES.find(c => c.code === value);
    const selectedMaster = (selectedCurr || value) ? WORLD_CURRENCIES.find(w => w.code === (selectedCurr?.code || value)) : null;
    
    let selectedFlagNode = '❓';
    if (selectedMaster && selectedMaster.countryCode) {
        selectedFlagNode = <img src={`https://flagcdn.com/w40/${selectedMaster.countryCode}.png`} width="24" alt="flag" style={{ borderRadius: '2px' }} />;
    } else if (selectedCurr) {
        selectedFlagNode = selectedCurr.flag;
    }

    const displayCode = selectedCurr ? selectedCurr.code : value || t('currency_placeholder');

    return (
        <div className="custom-select-container" ref={containerRef} id={id}>
            <div
                className={`custom-select-trigger ${isOpen ? 'open' : ''} ${loading ? 'loading' : ''} ${minimal ? 'minimal' : ''}`}
                onPointerDown={(e) => {
                    e.preventDefault();
                    if (!loading) setIsOpen(!isOpen);
                }}
                tabIndex={0}
                style={minimal ? { background: 'transparent', border: 'none', padding: '4px', height: 'auto', outline: 'none', boxShadow: 'none' } : { justifyContent: 'center', height: '76px' }}
            >
                <div className="trigger-content" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ display: 'flex', alignItems: 'center' }}>{selectedFlagNode}</span>
                    <span style={{ fontSize: minimal ? '1rem' : '1.2rem', fontWeight: 'bold' }}>{displayCode}</span>
                </div>
            </div>

            {isOpen && !loading && createPortal(
                <ul className="custom-select-options align-right" style={{ ...dropdownStyle, top: dropdownStyle.top }}>
                    {currencies.map(curr => {
                        const master = WORLD_CURRENCIES.find(w => w.code === curr.code);
                        const flagNode = master && master.countryCode ?
                            <img src={`https://flagcdn.com/w40/${master.countryCode}.png`} width="24" alt="flag" style={{ borderRadius: '2px' }} /> :
                            curr.flag;

                        return (
                            <li
                                key={curr.id}
                                className={`custom-select-option ${value === curr.code ? 'selected' : ''}`}
                                onClick={() => handleSelect(curr.code)}
                            >
                                <span className="option-icon" style={{ display: 'flex', alignItems: 'center' }}>{flagNode}</span>
                                <span className="option-label" title={`${curr.code} - ${master ? master.name : curr.name}`}>
                                    {curr.code} - {master ? master.name : curr.name}
                                </span>
                            </li>
                        );
                    })}
                </ul>,
                document.body
            )}
        </div>
    );
}
