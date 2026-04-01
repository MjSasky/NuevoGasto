import React from 'react';
import { ShieldAlert, Mail } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { publicRuntime } from '../config/publicRuntime';

const Error403Page = () => {
    const { t } = useLanguage();

    const currentUrl = window.location.href;
    const supportEmail = publicRuntime.supportEmail;
    const mailtoLink = supportEmail
        ? `mailto:${supportEmail}?subject=App Check 403 Error&body=Hello,%0D%0A%0D%0AI encountered a 403 Permission Denied (App Check) error while using the Finance Tracker.%0D%0A%0D%0AURL: ${encodeURIComponent(currentUrl)}%0D%0ATime: ${new Date().toISOString()}%0D%0A%0D%0APlease help me fix this.`
        : null;

    return (
        <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            minHeight: '100vh', padding: '24px', textAlign: 'center', background: 'var(--bg-dark)'
        }}>
            <div className="glass-panel" style={{ padding: '40px', maxWidth: '500px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{
                    width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px'
                }}>
                    <ShieldAlert size={40} color="#ef4444" />
                </div>

                <h1 style={{ fontSize: '24px', fontWeight: '800', marginBottom: '16px', color: 'var(--text-primary)' }}>
                    {t('appCheckErrorTitle') || 'Connection Blocked (403)'}
                </h1>

                <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', lineHeight: '1.6' }}>
                    {t('appCheckErrorDesc') || 'Firebase App Check has blocked your connection. This usually happens if you are running on an unauthorized local port, or if the security token could not be verified.'}
                </p>

                <div style={{ padding: '16px', background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border-light)', marginBottom: '32px', width: '100%' }}>
                    <code style={{ color: '#ef4444', fontSize: '13px', wordBreak: 'break-all' }}>
                        FirebaseError: AppCheck: Fetch server returned an HTTP error status. HTTP status: 403.
                    </code>
                </div>

                {mailtoLink ? (
                    <a
                        href={mailtoLink}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px',
                            background: 'var(--primary-violet)', color: 'white', textDecoration: 'none',
                            borderRadius: '12px', fontWeight: '600', transition: 'background 0.2s', width: '100%', justifyContent: 'center'
                        }}
                        onMouseOver={(e) => e.currentTarget.style.background = '#7c3aed'}
                        onMouseOut={(e) => e.currentTarget.style.background = 'var(--primary-violet)'}
                    >
                        <Mail size={18} />
                        {t('contactSupport') || 'Contact Support'}
                    </a>
                ) : (
                    <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '14px' }}>
                        {t('contactSupport') || 'Contact Support'}: not configured for this build.
                    </p>
                )}
            </div>
        </div>
    );
};

export default Error403Page;
