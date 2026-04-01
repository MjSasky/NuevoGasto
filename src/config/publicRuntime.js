const readPublicEnv = (key, { required = false, defaultValue = '' } = {}) => {
    const rawValue = import.meta.env[key];

    if (rawValue === undefined || rawValue === null || rawValue === '') {
        if (required) {
            throw new Error(`Missing required public runtime config: ${key}`);
        }
        return defaultValue;
    }

    return rawValue;
};

const readBooleanEnv = (key, defaultValue = false) => {
    const rawValue = import.meta.env[key];

    if (rawValue === undefined || rawValue === null || rawValue === '') {
        return defaultValue;
    }

    return String(rawValue).toLowerCase() === 'true';
};

export const publicRuntime = {
    firebaseApiKey: readPublicEnv('VITE_FIREBASE_API_KEY', { required: true }),
    firebaseAuthDomain: readPublicEnv('VITE_FIREBASE_AUTH_DOMAIN', { required: true }),
    firebaseProjectId: readPublicEnv('VITE_FIREBASE_PROJECT_ID', { required: true }),
    firebaseStorageBucket: readPublicEnv('VITE_FIREBASE_STORAGE_BUCKET', { required: true }),
    firebaseMessagingSenderId: readPublicEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', { required: true }),
    firebaseAppId: readPublicEnv('VITE_FIREBASE_APP_ID', { required: true }),
    recaptchaSiteKey: readPublicEnv('VITE_RECAPTCHA_SITE_KEY', { required: true }),
    googleClientId: readPublicEnv('VITE_GOOGLE_CLIENT_ID'),
    whatsappApiUrl: readPublicEnv('VITE_WHATSAPP_API_URL').replace(/\/$/, ''),
    supportEmail: readPublicEnv('VITE_SUPPORT_EMAIL'),
    enableWhatsAppAuth: readBooleanEnv('VITE_ENABLE_WHATSAPP_AUTH', false),
    enableWhatsAppLinking: readBooleanEnv('VITE_ENABLE_WHATSAPP_LINKING', false),
    enableIpLocationFallback: readBooleanEnv('VITE_ENABLE_IP_GEOLOCATION_FALLBACK', false)
};
