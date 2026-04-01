import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { getCategoriesQuery, DEFAULT_CATEGORIES } from '../services/categoryService';
import { auth } from '../firebase';
import { useLanguage } from '../contexts/LanguageContext';
import './CategorySelect.css';

export default function CategorySelect({ userId, id, name, value, onChange }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [categories, setCategories] = useState([]);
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
                    setCategories(currentCats => currentCats.length === 0 ? DEFAULT_CATEGORIES : currentCats);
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
        const unsubscribeSnapshot = onSnapshot(getCategoriesQuery(userId), (snapshot) => {
            let cats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            cats.sort((a, b) => {
                const countDiff = (b.usageCount || 0) - (a.usageCount || 0);
                if (countDiff !== 0) return countDiff;
                const timeA = a.createdAt?.toMillis() || 0;
                const timeB = b.createdAt?.toMillis() || 0;
                return timeA - timeB;
            });

            setCategories(cats);
            setLoading(false);

            if (cats.length > 0) {
                localStorage.setItem('finance_offline_most_used_categoria', cats[0].name);

                const currentVal = valueRef.current;
                const exists = cats.some(c => c.name === currentVal);
                if (!exists || !currentVal) {
                    onChangeRef.current({
                        target: {
                            name,
                            value: cats[0].name
                        }
                    });
                }
            }
        }, (error) => {
            console.error("Error fetching categories for select:", error);
            setLoading(false);
        });

        return () => unsubscribeSnapshot();
    }, [userId]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                // If the click is inside the portal menu, don't close.
                // We identify the portal by checking if event.target is inside a .custom-select-options class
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
            setDropdownStyle({
                position: 'fixed', // relative to viewport because of getBoundingClientRect
                top: rect.bottom + 8,
                left: rect.left,
                minWidth: rect.width,
                width: 'max-content',
                maxWidth: `calc(100vw - ${rect.left}px - 16px)`, // Prevent right overflow
                zIndex: 99999
            });
        }
    }, [isOpen]);

    // Close on scroll to prevent detached UI
    useEffect(() => {
        const handleScroll = (e) => {
            if (isOpen && !e.target.closest('.custom-select-options')) {
                setIsOpen(false);
            }
        };
        window.addEventListener('scroll', handleScroll, true); // Use capture phase to catch internal scrolling
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [isOpen]);

    const handleSelect = (categoryName) => {
        onChange({
            target: {
                name,
                value: categoryName
            }
        });
        setIsOpen(false);
    };

    const isPrestamo = value === 'Préstamo' || value === t('label_loan');
    const fallbackCat = categories.find(c => c.name === value) || DEFAULT_CATEGORIES.find(c => c.name === value);
    const resolvedCat = isPrestamo ? { name: value, icon: '🤝' } : (fallbackCat || { name: value || t('category_placeholder'), icon: value ? '📁' : '❓' });
    const displayIcon = resolvedCat.icon;

    return (
        <div className="custom-select-container" ref={containerRef} id={id}>
            <div
                className={`custom-select-trigger ${isOpen ? 'open' : ''} ${loading ? 'loading' : ''}`}
                onPointerDown={(e) => {
                    e.preventDefault();
                    if (!loading) setIsOpen(!isOpen);
                }}
                tabIndex={0}
            >
                <div className="trigger-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingLeft: '8px', gap: '8px' }}>
                    <span className="icon-large">{displayIcon}</span>
                    <span className="category-name-desktop">{resolvedCat.name}</span>
                </div>
            </div>

            {isOpen && !loading && createPortal(
                <ul className="custom-select-options" style={dropdownStyle}>
                    {categories.length === 0 && (
                        <li className="custom-select-option disabled">
                            <span className="option-label">{t('category_placeholder')}</span>
                        </li>
                    )}
                    {categories.map(cat => (
                        <li
                            key={cat.id}
                            className={`custom-select-option ${value === cat.name ? 'selected' : ''}`}
                            onClick={() => handleSelect(cat.name)}
                        >
                            <span className="option-icon">{cat.icon}</span>
                            <span className="option-label">{cat.name}</span>
                        </li>
                    ))}
                </ul>,
                document.body
            )}
        </div>
    );
}
