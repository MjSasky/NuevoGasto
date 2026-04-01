import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentSingleTabManager } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { publicRuntime } from './config/publicRuntime';

const firebaseConfig = {
    apiKey: publicRuntime.firebaseApiKey,
    authDomain: publicRuntime.firebaseAuthDomain,
    projectId: publicRuntime.firebaseProjectId,
    storageBucket: publicRuntime.firebaseStorageBucket,
    messagingSenderId: publicRuntime.firebaseMessagingSenderId,
    appId: publicRuntime.firebaseAppId
};

const app = initializeApp(firebaseConfig);

if (import.meta.env.DEV) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

// App Check — must be initialized before auth and firestore
initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(publicRuntime.recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true
});

export const db = initializeFirestore(app, {
    localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager({ forceOwnership: true }),
        cacheSizeBytes: 50 * 1024 * 1024
    })
});

export const auth = getAuth(app);
export const authReady = setPersistence(auth, browserLocalPersistence);
export const googleProvider = new GoogleAuthProvider();
