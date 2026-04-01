import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { getPaymentTypesQuery, DEFAULT_PAYMENT_TYPES } from '../services/paymentService';
import { auth } from '../firebase';
import './CategorySelect.css'; // Reusing the same select styles
import { useLanguage } from '../contexts/LanguageContext';

export default function PaymentTypeSelect({ userId, id, name, value, onChange }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [paymentTypes, setPaymentTypes] = useState([]);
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
                    setPaymentTypes(currentTypes => currentTypes.length === 0 ? DEFAULT_PAYMENT_TYPES : currentTypes);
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

        const unsubscribeSnapshot = onSnapshot(getPaymentTypesQuery(userId), (snapshot) => {
            let pts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            pts.sort((a, b) => {
                const countDiff = (b.usageCount || 0) - (a.usageCount || 0);
                if (countDiff !== 0) return countDiff;
                const timeA = a.createdAt?.toMillis() || 0;
                const timeB = b.createdAt?.toMillis() || 0;
                return timeA - timeB;
            });

            setPaymentTypes(pts);
            setLoading(false);

            if (pts.length > 0) {
                localStorage.setItem('finance_offline_most_used_tipoPago', pts[0].name);

                const currentVal = valueRef.current;
                const exists = pts.some(p => p.name === currentVal);
                if (!exists || !currentVal) {
                    onChangeRef.current({
                        target: {
                            name,
                            value: pts[0].name
                        }
                    });
                }
            }
        }, (error) => {
            console.error("Error fetching payment types for select:", error);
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
            setDropdownStyle({
                position: 'fixed',
                top: rect.bottom + 8,
                left: 'auto',
                right: window.innerWidth - rect.right,
                minWidth: rect.width,
                width: 'max-content',
                maxWidth: `calc(${rect.right}px - 16px)`, // Prevent left overflow
                zIndex: 99999
            });
        }
    }, [isOpen]);

    useEffect(() => {
        const handleScroll = (e) => {
            if (isOpen && !e.target.closest('.custom-select-options')) {
                setIsOpen(false);
            }
        };
        window.addEventListener('scroll', handleScroll, true);
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [isOpen]);

    const handleSelect = (paymentName) => {
        onChange({
            target: {
                name,
                value: paymentName
            }
        });
        setIsOpen(false);
    };

    const selectedPt = paymentTypes.find(p => p.name === value) || DEFAULT_PAYMENT_TYPES.find(p => p.name === value);
    const displayLabel = selectedPt ? selectedPt.name : value || t('payment_type_placeholder');

    return (
        <div className="custom-select-container" ref={containerRef} id={id}>
            <div
                className={`custom-select-trigger ${isOpen ? 'open' : ''} ${loading ? 'loading' : ''}`}
                onPointerDown={(e) => {
                    e.preventDefault();
                    if (!loading) setIsOpen(!isOpen);
                }}
                tabIndex={0}
                style={{ justifyContent: 'center', padding: '0' }}
            >
                <div className="trigger-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: '500' }}>{displayLabel}</span>
                </div>
            </div>

            {isOpen && !loading && createPortal(
                <ul className="custom-select-options" style={dropdownStyle}>
                    {paymentTypes.map(pt => (
                        <li
                            key={pt.id}
                            className={`custom-select-option ${value === pt.name ? 'selected' : ''}`}
                            onClick={() => handleSelect(pt.name)}
                            style={{ justifyContent: 'flex-start' }}
                        >
                            <span className="option-label" style={{ fontWeight: '500' }}>{pt.name}</span>
                        </li>
                    ))}
                </ul>,
                document.body
            )}
        </div>
    );
}
