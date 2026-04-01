/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect } from 'react';
import { db, auth } from '../firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }) => {
    const [language, setLanguage] = useState(() => {
        return localStorage.getItem('finance_app_language') || 'es-AR';
    });
    const [dateFormat, setDateFormatState] = useState(() => {
        return localStorage.getItem('finance_app_date_format') || 'normal'; // 'normal' or 'american'
    });

    useEffect(() => {
        localStorage.setItem('finance_app_language', language);
        document.documentElement.lang = language;
    }, [language]);

    useEffect(() => {
        localStorage.setItem('finance_app_date_format', dateFormat);
    }, [dateFormat]);

    useEffect(() => {
        let unsubscribeDoc = null;

        const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
            if (user) {
                const userRef = doc(db, 'users', user.uid);

                // First check if a document exists, if not, create it with defaultValue.
                // If it exists but is missing language or dateFormat (legacy users), patch them.
                try {
                    const userSnap = await getDoc(userRef);
                    if (!userSnap.exists()) {
                        await setDoc(userRef, { language, dateFormat }, { merge: true });
                    } else {
                        const data = userSnap.data();
                        const updates = {};
                        if (!data.language) updates.language = language;
                        if (!data.dateFormat) updates.dateFormat = dateFormat;
                        if (Object.keys(updates).length > 0) {
                            await setDoc(userRef, updates, { merge: true });
                        }
                    }
                } catch (e) {
                    if (e.code === 'permission-denied') {
                        console.info('Cloud language sync disabled (missing permissions). Using localStorage.');
                    } else {
                        console.error('Error fetching initial language prefs:', e);
                    }
                }

                // Attach the real-time listener for cross-session sync
                unsubscribeDoc = onSnapshot(userRef, (docSnap) => {
                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        if (data.language) {
                            const newLang = data.language;
                            // Avoid unnecessary state updates if it's already the same
                            setLanguage((prevLang) => {
                                if (prevLang !== newLang) {
                                    localStorage.setItem('finance_app_language', newLang);
                                    return newLang;
                                }
                                return prevLang;
                            });
                        }
                        if (data.dateFormat) {
                            const newFormat = data.dateFormat;
                            setDateFormatState((prevFormat) => {
                                if (prevFormat !== newFormat) {
                                    localStorage.setItem('finance_app_date_format', newFormat);
                                    return newFormat;
                                }
                                return prevFormat;
                            });
                        }
                    }
                }, (error) => {
                    if (error.code !== 'permission-denied') {
                        console.error('Error listening to language prefs:', error);
                    }
                });
            } else {
                // User signed out, clean up listener
                if (unsubscribeDoc) {
                    unsubscribeDoc();
                    unsubscribeDoc = null;
                }
            }
        });

        // Cleanup function for unmount
        return () => {
            if (unsubscribeDoc) unsubscribeDoc();
            unsubscribeAuth();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const changeLanguage = async (newLang) => {
        if (newLang === language) return; // Prevent redundant writes if already same

        setLanguage(newLang);
        localStorage.setItem('finance_app_language', newLang);
        if (auth.currentUser) {
            try {
                const userRef = doc(db, 'users', auth.currentUser.uid);
                await setDoc(userRef, { language: newLang }, { merge: true });
            } catch (error) {
                if (error.code !== 'permission-denied') {
                    console.error('Failed to update language on server:', error);
                }
            }
        }
    };

    const setDateFormat = async (newFormat) => {
        if (newFormat === dateFormat) return; // Prevent redundant writes

        setDateFormatState(newFormat);
        localStorage.setItem('finance_app_date_format', newFormat);
        if (auth.currentUser) {
            try {
                const userRef = doc(db, 'users', auth.currentUser.uid);
                await setDoc(userRef, { dateFormat: newFormat }, { merge: true });
            } catch (error) {
                if (error.code !== 'permission-denied') {
                    console.error('Failed to update dateFormat on server:', error);
                }
            }
        }
    };

    const t = (key) => {
        const dictionary = translations[language] || translations['en'];
        return dictionary[key] || key; // Return key if translation is missing
    };

    const formatDate = (dateStringOrObj, options = {}) => {
        if (!dateStringOrObj) return '';

        let dateObj = dateStringOrObj;
        // Check if string that needs explicit timezone fixing (YYYY-MM-DD behavior)
        if (typeof dateStringOrObj === 'string') {
            const datePart = dateStringOrObj.split('T')[0];
            const parts = datePart.split('-');
            if (parts.length === 3) {
                dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
            } else {
                dateObj = new Date(datePart);
            }
        }

        // If options are provided (like long weekday names)
        if (Object.keys(options).length > 0) {
            // Is it just requesting a strict numeric day/month replacement (Dashboard lists)?
            if (options.day === '2-digit' && options.month === '2-digit' && !options.year && !options.weekday) {
                const day = String(dateObj.getDate()).padStart(2, '0');
                const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                return dateFormat === 'american' ? `${month}/${day}` : `${day}/${month}`;
            }

            // Otherwise, it's text (Activity View headers). Respect the physical app language!
            const languageLocale = language === 'en' ? 'en-US' : 'es-AR';
            return dateObj.toLocaleDateString(languageLocale, options);
        }

        // Standard formatting with no options
        const day = String(dateObj.getDate()).padStart(2, '0');
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const year = dateObj.getFullYear();

        return dateFormat === 'american' ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage: changeLanguage, t, dateFormat, setDateFormat, formatDate }}>
            {children}
        </LanguageContext.Provider>
    );
};

// Clean Translation Extraction
import { enTranslations } from '../locales/en';
import { esArTranslations } from '../locales/es-AR';

export const translations = {
    'en': enTranslations,
    'es-AR': esArTranslations
};
