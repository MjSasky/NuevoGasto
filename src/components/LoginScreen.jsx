import { useState, useEffect, useRef } from 'react';
import { signInWithPopup, signInWithCredential, GoogleAuthProvider, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, signInWithCustomToken } from 'firebase/auth';
import { createPortal } from 'react-dom';
import { COUNTRY_CODES } from '../utils/countryCodes';
import { auth, googleProvider } from '../firebase';
import './LoginScreen.css';
import { useLanguage } from '../contexts/LanguageContext';
import packageInfo from '../../package.json';
import { publicRuntime } from '../config/publicRuntime';

export default function LoginScreen() {
    const { t, language, setLanguage } = useLanguage();
    const whatsappAuthEnabled = publicRuntime.enableWhatsAppAuth && Boolean(publicRuntime.whatsappApiUrl);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const [showCancel, setShowCancel] = useState(false);
    const cancelTimerRef = useRef(null);
    const isMountedRef = useRef(true);

    // Dynamic background particles
    const [particles, setParticles] = useState([]);

    useEffect(() => {
        const colors = ['#8A2BE2', '#C0C0C0', '#000000']; // Purple, Silver, Black
        const newParticles = Array.from({ length: 150 }).map((_, i) => ({
            id: i,
            left: Math.random() * 100,
            top: Math.random() * 100,
            animDuration: 15 + Math.random() * 20,
            animDelay: Math.random() * -30,
            color: colors[Math.floor(Math.random() * colors.length)]
        }));
        setParticles(newParticles);
    }, []);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            // Mark unmounted — prevents setState on unmounted component
            isMountedRef.current = false;
            // Clear cancel timer if login was in progress when component unmounted
            if (cancelTimerRef.current) {
                clearTimeout(cancelTimerRef.current);
                cancelTimerRef.current = null;
            }
        };
    }, []);

    // Email Link State
    const [email, setEmail] = useState('');
    const [emailSent, setEmailSent] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [resendCount, setResendCount] = useState(0);

    const [clicks, setClicks] = useState(0);
    const [emojis, setEmojis] = useState([]);

    // WhatsApp Login State
    const [waStep, setWaStep] = useState('initial'); // 'initial', 'phone_input', 'otp_input'
    const [waPrefix, setWaPrefix] = useState('+54');
    const [waPhone, setWaPhone] = useState('');
    const [waOtp, setWaOtp] = useState('');
    
    // Prefix Dropdown State
    const [showPrefixDropdown, setShowPrefixDropdown] = useState(false);
    const prefixBtnRef = useRef(null);
    const [dropdownStyle, setDropdownStyle] = useState({});

    useEffect(() => {
        if (showPrefixDropdown && prefixBtnRef.current) {
            const rect = prefixBtnRef.current.getBoundingClientRect();
            setDropdownStyle({
                position: 'fixed',
                top: rect.bottom + 5,
                left: rect.left,
                minWidth: '200px',
                zIndex: 99999
            });
        }
    }, [showPrefixDropdown]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (prefixBtnRef.current && !prefixBtnRef.current.contains(event.target)) {
                if (!event.target.closest('.wa-prefix-dropdown')) {
                    setShowPrefixDropdown(false);
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleFooterClick = () => {
        setClicks(prev => prev + 1);
        if (clicks >= 3) { // Start showing emojis after 4 fast clicks
            spawnEasterEgg();
        }
    };

    const spawnEasterEgg = () => {
        const id = Date.now() + Math.random();
        const startX = Math.random() * window.innerWidth;
        const duration = 2000 + Math.random() * 1500; // between 2s and 3.5s

        setEmojis(prev => [...prev, { id, startX, duration }]);

        setTimeout(() => {
            setEmojis(prev => prev.filter(e => e.id !== id));
        }, duration);
    };

    useEffect(() => {
        if (clicks > 0) {
            const timer = setTimeout(() => setClicks(0), 1000); // Wait up to 1 second between clicks before resetting combo
            return () => clearTimeout(timer);
        }
    }, [clicks]);

    // Handle Email Link Verification on Load
    useEffect(() => {
        const verifyEmailLink = async () => {
            if (isSignInWithEmailLink(auth, window.location.href)) {
                let savedEmail = window.localStorage.getItem('emailForSignIn');
                if (!savedEmail) {
                    // If opened on a different device than where the link was requested
                    savedEmail = window.prompt('Por favor, ingresá tu email para confirmar:');
                }

                if (savedEmail) {
                    setLoading(true);
                    try {
                        await signInWithEmailLink(auth, savedEmail, window.location.href);
                        window.localStorage.removeItem('emailForSignIn');
                    } catch (err) {
                        console.error('Error signing in with email link', err);
                        setError(t('login_link_error'));
                    } finally {
                        setLoading(false);
                    }
                }

                // Clear the URL so we don't try to log them in again if they reload or sign out
                if (window.history && window.history.replaceState) {
                    window.history.replaceState({}, document.title, window.location.pathname);
                }
            }
        };
        verifyEmailLink();
    }, []);

    // Cooldown Timer
    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [cooldown]);

    const handleCancelLogin = () => {
        // UI reset only. The underlying Firebase promise keeps running in the background.
        // If it eventually resolves, onAuthStateChanged fires and logs the user in silently.
        // This is intentional — silent success after cancel is correct behavior.
        if (cancelTimerRef.current) {
            clearTimeout(cancelTimerRef.current);
            cancelTimerRef.current = null;
        }
        if (isMountedRef.current) {
            setLoading(false);
            setShowCancel(false);
            setError(null);
        }
    };

    const handleGoogleLogin = async () => {

        // --- Catch-All Popup execution to preserve synchronous click intent ---
        // We MUST execute this without awaiting anything else first to prevent Popup Blockers on Android/PC.
        let isIOSPWA = false;
        try {
            isIOSPWA = window.navigator.standalone === true && /iPad|iPhone|iPod/.test(navigator.userAgent);
        } catch (e) {
            // Ignore errors reading user-agent
        }

        if (!isIOSPWA) {
            // Everyone else — desktop, iOS Safari, Android
            try {
                // Execute popup IMMEDIATELY to preserve the user click gesture context.
                await signInWithPopup(auth, googleProvider);
                // onAuthStateChanged handles routing securely
            } catch (error) {
                if (isMountedRef.current) {
                    setLoading(false);
                }
                if (
                    error.code === 'auth/popup-blocked' ||
                    error.code === 'auth/popup-closed-by-user' ||
                    error.code === 'auth/cancelled-popup-request'
                ) {
                    if (isMountedRef.current) {
                        if (error.code === 'auth/popup-blocked') {
                            setError(t('login_in_app_browser_err') || "Pop-up bloqueado. Si estás en Instagram o Facebook, abrí esta página en Safari o Chrome.");
                        } else {
                            setError(t('login_popup_err') || "Login cancelado o bloqueado por el navegador.");
                        }
                    }
                } else {
                    if (isMountedRef.current) {
                        setError(t('login_popup_err') || "Error al iniciar sesión. Intentá de nuevo.");
                    }
                    console.error('Google login error:', error.code, error.message);
                }
            }
            return;
        }

        // --- If iOS PWA falls through directly to here ---

        // In-app browser guard for PWA just in case
        const isInAppBrowser = /Instagram|FBAN|FBAV|Twitter|Line\//.test(navigator.userAgent);
        if (isInAppBrowser) {
            setError(
                t('login_in_app_browser_err') ||
                "Para iniciar sesión con Google, abrí esta página en Safari o Chrome."
            );
            return;
        }

        // --- Reset UI state for GIS rendering ---
        if (isMountedRef.current) {
            setLoading(true);
            setError(null);
            setShowCancel(false);
        }

        // --- Cancel escape hatch ---
        cancelTimerRef.current = setTimeout(() => {
            if (isMountedRef.current) {
                setShowCancel(true);
            }
        }, 10000);

        const cleanup = () => {
            if (cancelTimerRef.current) {
                clearTimeout(cancelTimerRef.current);
                cancelTimerRef.current = null;
            }
        };

        if (isIOSPWA) {
            // Wait for GIS script to be ready
            if (!publicRuntime.googleClientId) {
                cleanup();
                if (isMountedRef.current) {
                    setError(t('login_popup_err') || 'Error al iniciar sesion. Intenta de nuevo.');
                    setLoading(false);
                }
                return;
            }

            if (!window.google?.accounts?.id) {
                cleanup();
                if (isMountedRef.current) {
                    setError(t('login_popup_err') || "Error al iniciar sesión. Intentá de nuevo.");
                    setLoading(false);
                }
                return;
            }

            // Use GIS in-page flow — never leaves the app
            window.google.accounts.id.initialize({
                client_id: publicRuntime.googleClientId,
                callback: async (response) => {
                    try {
                        const credential = GoogleAuthProvider.credential(response.credential);
                        await signInWithCredential(auth, credential);
                        cleanup();
                        // onAuthStateChanged handles the rest
                    } catch (error) {
                        cleanup();
                        if (isMountedRef.current) {
                            setError(t('login_popup_err') || "Error al iniciar sesión. Intentá de nuevo.");
                            setLoading(false);
                        }
                        console.error('GIS login error:', error);
                    }
                },
                cancel_on_tap_outside: false, // prevent accidental cooldown from mis-taps
                error_callback: () => {
                    // GIS failed to initialize — iOS PWA CANNOT use popups
                    cleanup();
                    if (isMountedRef.current) {
                        setError(t('login_in_app_browser_err') || "Abrí esta página en Safari para iniciar sesión.");
                        setLoading(false);
                    }
                }
            });
            window.google.accounts.id.prompt((notification) => {
                if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                    // Cooldown active, opted out, or no Google session —
                    // iOS PWA CANNOT fallback to popups.
                    cleanup();
                    if (isMountedRef.current) {
                        setError(t('login_in_app_browser_err') || "Para iniciar sesión con Google de forma segura, abrí esta página directamente en Safari.");
                        setLoading(false);
                    }
                }
            });
        }
    };

    const handleSendLink = async (e) => {
        if (e) e.preventDefault();

        if (!email || !email.includes('@')) {
            setError(t('login_email_error'));
            return;
        }

        if (resendCount >= 3) {
            setError("Límite de reintentos alcanzado. Probá más tarde.");
            return;
        }

        setLoading(true);
        setError(null);

        const actionCodeSettings = {
            url: window.location.href, // This returns them to the exact URL they are on
            handleCodeInApp: true
        };

        try {
            await sendSignInLinkToEmail(auth, email, actionCodeSettings);
            window.localStorage.setItem('emailForSignIn', email);
            setEmailSent(true);
            setCooldown(60);
            setResendCount(prev => prev + 1);
        } catch (err) {
            console.error("Email Link error: ", err);
            setError(`Error al enviar el link: ${err.message}. Revise su conexión o si el método Email Link está habilitado en Firebase.`);
        } finally {
            setLoading(false);
        }
    };

    const handleWaRequestOtp = async (e) => {
        if (e) e.preventDefault();
        if (!waPhone || waPhone.length < 5) {
            setError(t('error_required_field') || 'Número inválido');
            return;
        }
    
        setLoading(true);
        setError(null);
    
        const cleanPhone = waPhone.replace(/\D/g, '');
        const formattedPhone = `${waPrefix}${cleanPhone}`;

        console.log("🔥 [STEP 1] WA REQ OTP REQUEST 🔥");
        console.log("Payload:", { phone: formattedPhone });
    
        try {
            if (!whatsappAuthEnabled) {
                throw new Error('El login con WhatsApp no esta habilitado en esta instancia.');
            }

            const url = publicRuntime.whatsappApiUrl;
            const response = await fetch(`${url}/login-with-phone`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: formattedPhone })
            });
            
            const data = await response.json();
            
            if (!response.ok || !data.success) {
                if (response.status === 404) {
                    throw new Error(t('login_wa_err_not_registered'));
                } else {
                    throw new Error(data.message || 'Error al enviar OTP');
                }
            }
    
            setWaStep('otp_input');
        } catch (err) {
            console.error('WhatsApp OTP Error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };
    
    const handleWaVerifyOtp = async (e) => {
        if (e) e.preventDefault();
        if (!waOtp || waOtp.length < 6) {
            setError(t('login_wa_err_invalid'));
            return;
        }
    
        setLoading(true);
        setError(null);
    
        const cleanPhone = waPhone.replace(/\D/g, '');
        const formattedPhone = `${waPrefix}${cleanPhone}`;

        console.log("🔥 [STEP 2] WA VERIFY REQUEST 🔥");
        console.log("Payload:", { phone: formattedPhone, code: waOtp });
    
        try {
            if (!whatsappAuthEnabled) {
                throw new Error('El login con WhatsApp no esta habilitado en esta instancia.');
            }

            const url = publicRuntime.whatsappApiUrl;
            const response = await fetch(`${url}/verify-login-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: formattedPhone, code: waOtp })
            });
            
            const data = await response.json();
    
            if (!response.ok || !data.success) {
                if (response.status === 400 || response.status === 401 || data.message?.includes('inválido')) {
                    throw new Error(t('login_wa_err_invalid'));
                } else if (response.status === 410 || data.message?.includes('expirado')) {
                    throw new Error(t('login_wa_err_expired'));
                } else {
                    throw new Error(data.message || 'Error al verificar OTP');
                }
            }
    
            if (data.token) {
                await signInWithCustomToken(auth, data.token);
                // Login successful! onAuthStateChanged will handle routing
            } else {
                throw new Error('No se recibió el token de autenticación');
            }
    
        } catch (err) {
            console.error('WhatsApp Verify Error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            <div className="background-glow login-glow"></div>

            {/* Background Particles Container */}
            <div className="particles-container">
                {particles.map(p => (
                    <div
                        key={p.id}
                        className="money-particle"
                        style={{
                            left: `${p.left}%`,
                            top: `${p.top}%`,
                            color: p.color,
                            animationDuration: `${p.animDuration}s`,
                            animationDelay: `${p.animDelay}s`
                        }}
                    >
                        $
                    </div>
                ))}
            </div>

            <div className="login-card pop-in">
                <div className="login-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem' }}>
                    <h1 style={{
                        fontSize: '2.8rem',
                        fontWeight: 800,
                        margin: 0,
                        background: 'linear-gradient(135deg, #ffffff, #a881e6)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        letterSpacing: '-1px'
                    }}>NuevoGasto.cv</h1>
                    <h2 style={{ fontSize: '1.6rem', fontWeight: 500, margin: 0, color: '#e0e0e0' }}>{t('app_title')}</h2>
                    <p style={{ color: '#a0a0a0', fontSize: '1.05rem', margin: 0, maxWidth: '80%', textAlign: 'center' }}>{t('login_subtitle')}</p>
                </div>

                <div className="login-lang-selector">
                    <button
                        className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                        onClick={() => setLanguage('en')}
                        type="button"
                    >
                        <img src="https://flagcdn.com/w20/us.png" alt="English" className="flag-icon" /> EN
                    </button>
                    <button
                        className={`lang-btn ${language === 'es-AR' || language === 'es' ? 'active' : ''}`}
                        onClick={() => setLanguage('es-AR')}
                        type="button"
                    >
                        <img src="https://flagcdn.com/w20/ar.png" alt="Español" className="flag-icon" /> ES
                    </button>
                </div>

                {error && <div className="error-text" style={{ textAlign: 'center', marginBottom: '1rem' }}>{error}</div>}

                <div className="login-actions">
                    {waStep === 'initial' ? (
                        <>
                            <button
                                className="google-btn pop-in"
                                onClick={handleGoogleLogin}
                                disabled={loading}
                            >
                                {loading ? (
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'center' }}>
                                        <span style={{
                                            width: '16px',
                                            height: '16px',
                                            border: '2px solid rgba(255,255,255,0.2)',
                                            borderTop: '2px solid white',
                                            borderRadius: '50%',
                                            animation: 'spin 0.8s linear infinite',
                                            display: 'inline-block',
                                            flexShrink: 0
                                        }} />
                                        {t('login_connecting')}
                                    </span>
                                ) : (
                                    <>
                                        <img
                                            src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                                            alt="G"
                                            className="google-icon"
                                        />
                                        {t('login_btn')}
                                    </>
                                )}
                            </button>

                            {/* Cancel escape hatch — appears only after 10s of hanging, invisible on fast logins */}
                            {showCancel && (
                                <button
                                    onClick={handleCancelLogin}
                                    style={{
                                        background: 'transparent',
                                        border: 'none',
                                        color: 'rgba(255,255,255,0.35)',
                                        fontSize: '13px',
                                        cursor: 'pointer',
                                        padding: '4px 8px',
                                        marginTop: '-8px',
                                        transition: 'color 0.2s',
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.color = 'rgba(255,255,255,0.75)'}
                                    onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.35)'}
                                >
                                    {t('login_cancel') || 'Cancelar'}
                                </button>
                            )}

                            {whatsappAuthEnabled && (
                            <button
                                className="google-btn wa-btn pop-in"
                                onClick={() => { setError(null); setWaStep('phone_input'); }}
                                disabled={loading}
                            >
                                <span style={{ fontSize: '1.2rem', marginRight: '4px' }}>💬</span>
                                {t('login_btn_wa')}
                            </button>
                            )}

                            <div className="login-divider">
                                <span>O</span>
                            </div>

                            {!emailSent ? (
                                <form className="email-login-form pop-in" onSubmit={handleSendLink}>
                                    <input
                                        type="email"
                                        className="email-input"
                                        placeholder={t('login_email_placeholder')}
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        disabled={loading}
                                        required
                                    />
                                    {email.includes('@') && email.includes('.') && (
                                        <button
                                            type="submit"
                                            className="email-send-btn email-send-btn-small pop-in"
                                            style={{ alignSelf: 'center' }}
                                            disabled={loading || cooldown > 0}
                                        >
                                            {loading ? '...' : t('login_send_link')}
                                        </button>
                                    )}
                                </form>
                            ) : (
                                <div className="email-sent-box pop-in">
                                    <h4 className="success-text" dangerouslySetInnerHTML={{ __html: `✅ ${t('login_link_sent')}` }}></h4>
                                    <p className="email-info-text" dangerouslySetInnerHTML={{ __html: t('login_check_email_msg') }}></p>

                                    <button
                                        className="email-resend-btn"
                                        onClick={() => handleSendLink()}
                                        disabled={loading || cooldown > 0 || resendCount >= 3}
                                    >
                                        {cooldown > 0 ? `${t('login_resend')} (${cooldown}s)` : t('login_resend')}
                                    </button>
                                </div>
                            )}
                        </>
                    ) : waStep === 'phone_input' ? (
                        <form className="email-login-form pop-in" onSubmit={handleWaRequestOtp}>
                            <p style={{ color: '#ccc', fontSize: '0.9rem', marginBottom: '10px' }}>
                                Iniciá sesión usando el número registrado en WhatsApp.
                            </p>
                            <div className="wa-input-container">
                                <button
                                    type="button"
                                    className="wa-prefix"
                                    ref={prefixBtnRef}
                                    onClick={() => setShowPrefixDropdown(!showPrefixDropdown)}
                                    disabled={loading}
                                    style={{ cursor: 'pointer', outline: 'none' }}
                                >
                                    {COUNTRY_CODES.find(c => c.code === waPrefix) ? (
                                        <img src={`https://flagcdn.com/w20/${COUNTRY_CODES.find(c => c.code === waPrefix).countryCode}.png`} alt="flag" style={{ marginRight: '6px', borderRadius: '2px' }} />
                                    ) : null}
                                    {waPrefix}
                                    <span style={{ marginLeft: '4px', fontSize: '0.7em', paddingBottom: '2px' }}>▼</span>
                                </button>
                                
                                {showPrefixDropdown && !loading && createPortal(
                                    <ul className="wa-prefix-dropdown pop-in" style={{
                                        ...dropdownStyle,
                                        background: '#222',
                                        border: '1px solid #444',
                                        borderRadius: '8px',
                                        padding: '5px 0',
                                        margin: 0,
                                        listStyle: 'none',
                                        maxHeight: '250px',
                                        overflowY: 'auto',
                                        boxShadow: '0 4px 20px rgba(0,0,0,0.5)'
                                    }}>
                                        {COUNTRY_CODES.map(country => (
                                            <li
                                                key={country.countryCode}
                                                onClick={() => { setWaPrefix(country.code); setShowPrefixDropdown(false); }}
                                                style={{
                                                    padding: '10px 15px',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '10px',
                                                    color: '#fff',
                                                    fontSize: '0.95rem',
                                                    background: waPrefix === country.code ? 'rgba(255,255,255,0.1)' : 'transparent',
                                                    transition: 'background 0.2s'
                                                }}
                                                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                                                onMouseLeave={(e) => waPrefix !== country.code ? e.currentTarget.style.background = 'transparent' : null}
                                            >
                                                <img src={`https://flagcdn.com/w20/${country.countryCode}.png`} alt="flag" style={{ borderRadius: '2px' }} />
                                                <span style={{ fontWeight: 'bold', width: '40px' }}>{country.code}</span>
                                                <span style={{ color: '#ccc' }}>{country.name}</span>
                                            </li>
                                        ))}
                                    </ul>,
                                    document.body
                                )}

                                <input
                                    type="tel"
                                    className="email-input"
                                    placeholder={t('login_wa_phone_placeholder')}
                                    value={waPhone}
                                    onChange={(e) => setWaPhone(e.target.value)}
                                    disabled={loading}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                <button
                                    type="button"
                                    className="email-resend-btn"
                                    onClick={() => { setError(null); setWaStep('initial'); setWaPhone(''); }}
                                    disabled={loading}
                                    style={{ flex: 1, margin: 0 }}
                                >
                                    {t('cancel')}
                                </button>
                                <button
                                    type="submit"
                                    className="email-send-btn wa-btn-submit"
                                    disabled={loading || waPhone.length < 8}
                                    style={{ flex: 2 }}
                                >
                                    {loading ? '...' : t('login_wa_send_otp')}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <form className="email-login-form pop-in" onSubmit={handleWaVerifyOtp}>
                            <h4 className="success-text" style={{ marginBottom: '5px' }}>💬 {t('login_wa_otp_sent')}</h4>
                            <p style={{ color: '#ccc', fontSize: '0.85rem', marginBottom: '15px' }}>
                                Ingresá el PIN de 6 dígitos que te llegó.
                            </p>
                            <input
                                type="text"
                                className="email-input"
                                placeholder={t('login_wa_otp_placeholder')}
                                value={waOtp}
                                onChange={(e) => setWaOtp(e.target.value)}
                                disabled={loading}
                                required
                                autoFocus
                                style={{ textAlign: 'center', letterSpacing: '8px', fontSize: '1.4rem', fontWeight: 'bold' }}
                                maxLength={6}
                            />
                            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                <button
                                    type="button"
                                    className="email-resend-btn"
                                    onClick={() => { setError(null); setWaStep('phone_input'); setWaOtp(''); }}
                                    disabled={loading}
                                    style={{ flex: 1, margin: 0 }}
                                >
                                    {t('login_wa_change_phone')}
                                </button>
                                <button
                                    type="submit"
                                    className="email-send-btn wa-btn-submit"
                                    disabled={loading || waOtp.length < 6}
                                    style={{ flex: 2 }}
                                >
                                    {loading ? '...' : t('login_wa_verify')}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
            <div className="developer-footer login-footer" onClick={handleFooterClick} style={{ cursor: 'pointer', userSelect: 'none' }}>
                {t('login_footer')} - v{packageInfo.version}
            </div>

            {emojis.map(e => (
                <div key={e.id} className="floating-emoji" style={{ left: e.startX, animationDuration: `${e.duration}ms` }}>
                    💲
                </div>
            ))}
        </div>
    );
}
