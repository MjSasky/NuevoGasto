import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import ExpenseForm from './components/ExpenseForm'
import './App.css'
import { collection, doc, serverTimestamp, setDoc, query, where, getDocs, limit, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged, signOut, getRedirectResult } from 'firebase/auth';
import { db, auth, authReady } from './firebase';
import { initializeDefaultCategories, incrementCategoryUsageByName } from './services/categoryService';
import { initializeDefaultCurrencies, incrementCurrencyUsageByCode } from './services/currencyService';
import { initializeDefaultPaymentTypes, incrementPaymentTypeUsageByName } from './services/paymentService';
import SettingsModal from './components/SettingsModal';
import LoginScreen from './components/LoginScreen';
import UserProfileModal from './components/UserProfileModal';
import { useLanguage } from './contexts/LanguageContext';
import { useAppInit } from './hooks/useAppInit';
import { useWallets } from './hooks/useWallets';
import { AppErrorScreen } from './components/AppScreens';
import { createLoan } from './services/loanService';
import { Suspense, lazy } from 'react';
import { Home, PieChart, List, LayoutGrid, Minus, CloudOff, CheckCircle, Plane, Trash2 } from 'lucide-react';
import { DashboardSkeleton, ActivitySkeleton } from './components/SkeletonLoader';
import { ErrorBoundary } from './components/ErrorBoundary';
import WalletSelector from './components/WalletSelector';
import { publicRuntime } from './config/publicRuntime';

// Global wrapper to intercept Vite chunk load failures (e.g., PWA cache misses on immediate clicks)
const lazyWithRetry = (componentImport) => {
  return lazy(async () => {
    try {
      return await componentImport();
    } catch (error) {
      console.warn('Handling dynamically imported module failure:', error);
      // Hard refresh if there's an actual failed chunk fetch (which happens on fast clicks during sw installation)
      // This will force the browser to grab the latest `index.html` from the server to get fresh chunk hashes
      const isChunkLoadFailed = error.message && error.message.includes('Failed to fetch dynamically imported module');
      if (isChunkLoadFailed) {
        window.location.reload();
      }
      throw error;
    }
  });
};

const DashboardContainer = lazyWithRetry(() => import('./components/DashboardContainer'));
const ActivityView = lazyWithRetry(() => import('./components/ActivityView'));
const TripsView = lazyWithRetry(() => import('./components/TripsView'));

const VIEW_ORDER = { home: 0, dashboard: 1, trips: 2, activity: 3 };

function App() {
  const { t, language } = useLanguage();
  const { user, authReady, isOnline } = useAppInit();
  const { wallets } = useWallets(user?.uid);

  const [selectedWallet, setSelectedWallet] = useState(null); // When user navigates, this rests internally, but for App closing it's a useState. Wait, App is root, so it only resets on full reload. We will reset it in handleNavClick.
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [currentView, setCurrentView] = useState('home'); // 'home', 'dashboard', 'activity', 'trips'
  const [animatingView, setAnimatingView] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // 'success', 'error', 'retrying', 'offline-saved', 'submitting'
  const [formKey, setFormKey] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [clicks, setClicks] = useState(0);
  const [emojis, setEmojis] = useState([]);
  const [isOfflineMinimized, setIsOfflineMinimized] = useState(false);
  const [isInlineTripsVisible, setIsInlineTripsVisible] = useState(false);
  const [syncedOfflineItems, setSyncedOfflineItems] = useState([]);
  const [deleteConfirmIdx, setDeleteConfirmIdx] = useState(null);
  const [profileImgError, setProfileImgError] = useState(false);

  useEffect(() => {
    if (isOnline) {
      setProfileImgError(false);
    }
  }, [user?.photoURL, isOnline]);

  const [pendingExpenses, setPendingExpenses] = useState(() => {
    const saved = localStorage.getItem('finance_pending_expenses');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const pendingCount = useMemo(() => pendingExpenses.length, [pendingExpenses]);

  // Process welcome toasts using the consolidated `user` state from `useAppInit`
  useEffect(() => {
    if (user && authReady) {
      const isNewUser = user.metadata &&
        Math.abs(new Date(user.metadata.creationTime) - new Date(user.metadata.lastSignInTime)) < 5000;

      if (isNewUser) {
        setStatus('welcome-new');
        setTimeout(() => setStatus(null), 5000);
      } else {
        // Debounce showing "welcome back" so it doesn't flicker on quick reloads 
        // if user just successfully opened it from cache.
        const lastWelcomeStr = sessionStorage.getItem('finance_last_welcome');
        const now = Date.now();
        if (!lastWelcomeStr || (now - parseInt(lastWelcomeStr)) > 1000 * 60 * 60) {
          setStatus('welcome-back');
          setTimeout(() => setStatus(null), 3000);
          sessionStorage.setItem('finance_last_welcome', now.toString());
        }
      }
    }
  }, [user, authReady]);

  // Fetch location (Internal helper)
  const fetchLocation = async (forcePrompt = false) => {
    const storedPreference = localStorage.getItem('finance_loc_enabled');
    let isEnabled = storedPreference === 'true';

    // If forcing a prompt (e.g. after first expense), we bypass the strict "enabled" check temporarily to ask them.
    if (forcePrompt) {
      isEnabled = true;
    }

    if (!isEnabled) {
      setCurrentLocation(null);
      return;
    }

    const fetchIpLocation = async () => {
      if (!publicRuntime.enableIpLocationFallback) {
        return;
      }

      try {
        const response = await fetch('https://ipapi.co/json/');
        const data = await response.json();
        if (data && data.latitude && data.longitude) {
          setCurrentLocation({ latitude: data.latitude, longitude: data.longitude, source: 'ip' });
        }
      } catch (err) { }
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, source: 'gps' });
          if (forcePrompt) localStorage.setItem('finance_loc_enabled', 'true');
        },
        () => {
          if (forcePrompt) {
            localStorage.setItem('finance_loc_enabled', 'false'); // They denied it
            setCurrentLocation(null);
            return;
          }
          fetchIpLocation();
        },
        { enableHighAccuracy: false, timeout: 15000, maximumAge: Infinity }
      );
    } else {
      fetchIpLocation();
    }
  };

  // Only run the default fetch check if the user is fully logged in and resolved
  useEffect(() => {
    if (user && authReady) {
      fetchLocation();
    }
  }, [user, authReady]);

  // Listen for custom event from UserProfileModal to toggle instantly
  useEffect(() => {
    const handler = () => fetchLocation(false);
    window.addEventListener('locationPrefChanged', handler);
    return () => window.removeEventListener('locationPrefChanged', handler);
  }, []);

  // Fetch user profile for Personal Wallet preferences
  useEffect(() => {
    if (!user || !user.uid) return;
    const userRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile(docSnap.data());
      }
    });
    return () => unsubscribe();
  }, [user]);

  // Easter Egg Combo Timer
  useEffect(() => {
    if (clicks > 0) {
      const timer = setTimeout(() => setClicks(0), 1000);
      return () => clearTimeout(timer);
    }
  }, [clicks]);

  // Handle Redirect Result explicitly for Mobile PWA 2FA robustness
  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result) {
          // Success handled by onAuthStateChanged, but we can log here if needed
        }
      })
      .catch((error) => {
        console.error("Redirect Login Error:", error);
        setStatus('error');
        setTimeout(() => setStatus(null), 5000);
      });
  }, []);

  const syncPendingExpenses = useCallback(async (isManual = false) => {
    if (!authReady || !user || !user.uid) {
      console.warn('syncPendingExpenses called without fully resolved user auth — aborting');
      return;
    }

    if (!isOnline) {
      if (isManual) {
        setStatus('offline-saved');
        setTimeout(() => setStatus(null), 4000);
        setFormKey(prev => prev + 1); // Reset form
      }
      return;
    }
    if (syncing || pendingExpenses.length === 0) return;

    setSyncing(true);
    if (isManual) setStatus('submitting');

    const remaining = [];

    for (const expense of pendingExpenses) {
      try {
        const newExpenseRef = doc(collection(db, 'users', user.uid, 'expenses'));
        await setDoc(newExpenseRef, {
          ...expense,
          createdAt: serverTimestamp()
        });
      } catch (err) {
        if (err.code === 'permission-denied') {
          console.warn("Sync aborted: permission denied (likely auth race condition). Waiting for full auth resolution.");
          if (isManual) {
            setStatus('error');
            setTimeout(() => setStatus(null), 3000);
          }
          setSyncing(false);
          return; // Instantly abort the entire loop
        }
        console.error("BG Sync failed for an expense", err);
        remaining.push(expense);
      }
    }

    if (remaining.length > 0) {
      localStorage.setItem('finance_pending_expenses', JSON.stringify(remaining));
      if (isManual) setStatus('error');
    } else {
      localStorage.removeItem('finance_pending_expenses');
      setSyncedOfflineItems([...pendingExpenses]);
      if (isManual) setStatus('sync-success'); // Changed from 'success' to 'sync-success'
    }
    setPendingExpenses(remaining);
    setSyncing(false);

    if (isManual) setTimeout(() => setStatus(null), 3000);
  }, [authReady, user, isOnline, pendingExpenses, syncing]);

  const handleDeletePending = (index) => {
    const updatedPending = [...pendingExpenses];
    updatedPending.splice(index, 1);

    setPendingExpenses(updatedPending);

    if (updatedPending.length > 0) {
      localStorage.setItem('finance_pending_expenses', JSON.stringify(updatedPending));
    } else {
      localStorage.removeItem('finance_pending_expenses');
    }
  };

  // Keep a fresh reference to the sync function to avoid stale closures without depending on its reactive triggers
  const syncRef = useRef(syncPendingExpenses);
  useEffect(() => {
    syncRef.current = syncPendingExpenses;
  }, [syncPendingExpenses]);

  // Background sync for offline expenses
  useEffect(() => {
    // Wait until fully authed completely
    if (!authReady || !user) return;

    const handleOnline = () => {
      // Small timeout to let navigator.onLine stabilize
      setTimeout(() => {
        if (navigator.onLine) syncRef.current(false);
      }, 1000);
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authReady, user]);

  // Sync on Auth resolution if coming online with pending items
  useEffect(() => {
    if (!authReady || !user) return;

    if (navigator.onLine) {
      const pending = JSON.parse(localStorage.getItem('finance_pending_expenses') || '[]');
      if (pending.length > 0) {
        // Run sync sequentially after auth unlocks
        setTimeout(() => syncRef.current(false), 500);
      }
    }
  }, [authReady, user]);

  // Handle iOS PWA returning to foreground (WebKit bug with 'online' event)
  useEffect(() => {
    if (!authReady || !user) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        const pending = JSON.parse(localStorage.getItem('finance_pending_expenses') || '[]');
        if (pending.length > 0) {
          syncRef.current(false);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [authReady, user]);

  // Initialize default data
  useEffect(() => {
    if (user && user.uid) {
      initializeDefaultCategories(user.uid);
      initializeDefaultCurrencies(user.uid);
      initializeDefaultPaymentTypes(user.uid);
    }
  }, [user]);

  const handleFooterClick = () => {
    setClicks(prev => prev + 1);
    if (clicks >= 3) spawnEasterEgg();
  };

  const navigateTo = (newView) => {
    if (newView === currentView) return;

    const currentIndex = VIEW_ORDER[currentView] ?? 0;
    const nextIndex = VIEW_ORDER[newView] ?? 0;
    const direction = nextIndex > currentIndex ? 'slide-in-right' : 'slide-in-left';

    setAnimatingView({ view: newView, direction });
    setCurrentView(newView);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimatingView(null);
      });
    });
  };

  const handleNavClick = (viewName) => {
    const isSameView = currentView === viewName;
    const modalWasOpen = showSettingsModal || showProfileModal;

    if (!isSameView) {
      navigateTo(viewName);
      // Reset selected wallet to Personal whenever navigating away from home
      if (currentView === 'home' && viewName !== 'home') {
        setSelectedWallet(null);
      }
    }

    setShowSettingsModal(false);
    setShowProfileModal(false);

    // Give DOM a tick to render new components
    setTimeout(() => {
      const scrollAreas = document.querySelectorAll('.page--scrollable, .form-section');
      scrollAreas.forEach(el => {
        if (isSameView) {
          if (modalWasOpen) return; // Do not scroll if we merely dismissed a modal
          // If already on the page, tapping the active tab scrolls to top/bottom
          const isAtBottom = Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop) < 10;
          el.scrollTo({ top: isAtBottom ? 0 : el.scrollHeight, behavior: 'smooth' });
        } else {
          // When navigating freshly, scroll to top unconditionally
          el.scrollTo({ top: 0, behavior: 'auto' });
        }
      });
    }, 50);
  };

  const spawnEasterEgg = () => {
    const id = Date.now() + Math.random();
    const startX = Math.random() * window.innerWidth;
    const duration = 2000 + Math.random() * 1500;
    setEmojis(prev => [...prev, { id, startX, duration }]);
    setTimeout(() => setEmojis(prev => prev.filter(e => e.id !== id)), duration);
  };

  const delay = ms => new Promise(res => setTimeout(res, ms));

  const saveExpenseToFirestore = async (fullData) => {
    const newExpenseRef = doc(collection(db, 'users', user.uid, 'expenses'));
    await setDoc(newExpenseRef, {
      ...fullData,
      // userId is omitted as ownership is securely enforced by the /users/{uid} document path
      createdAt: serverTimestamp()
    });
  };

  const handleSubmit = async (expenseData) => {
    setLoading(true);
    setStatus('submitting'); // This will be changed to 'saving' by the new toast logic

    try {
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-CA');
      const timeStr = now.toLocaleTimeString(language || 'es-AR', { hour: '2-digit', minute: '2-digit' });

      const fullData = {
        ...expenseData,
        montoTotal: typeof expenseData.montoTotal === 'number' ? expenseData.montoTotal : parseFloat(expenseData.montoTotal) || 0,
        date: dateStr,
        time: timeStr
      };

      // Multi-wallet interception
      if (selectedWallet) {
        if (!isOnline) {
          setStatus('error');
          showToast(t('wallet_offline_error'));
          setLoading(false);
          setStatus(null);
          return;
        }

        const walletExpenseRef = doc(collection(db, 'users', user.uid, 'walletExpenses'));
        await setDoc(walletExpenseRef, {
          walletId: selectedWallet.id,
          walletName: selectedWallet.name,
          montoTotal: fullData.montoTotal,
          moneda: fullData.moneda,
          categoria: fullData.categoria,
          tipoPago: fullData.tipoPago,
          nota: fullData.nota || '',
          date: fullData.date,
          time: fullData.time,
          gastoCompartido: 'No',
          cuotas: fullData.cuotas || 1,
          createdAt: serverTimestamp(),
          ...(fullData.isSubscription ? { 
            isSubscription: true,
            subscriptionFrequency: fullData.subscriptionFrequency || 'monthly'
          } : {}),
          ...(fullData.location ? { location: fullData.location } : {})
        });

        setStatus('success');
        setFormKey(prev => prev + 1);
        setLoading(false);
        setTimeout(() => setStatus(null), 4000);
        return; // Fully bypass standard expense / metrics / pendings logic
      }

      let attempts = 0;
      const maxAttempts = (!navigator.onLine || pendingExpenses.length > 0) ? 1 : 3;
      let success = false;

      while (attempts < maxAttempts && !success) {
        try {
          if (!isOnline) throw new Error("Offline");
          if (fullData.isLoan) {
            await createLoan(user.uid, fullData);
          } else {
            await saveExpenseToFirestore(fullData);
          }
          // If we made it here, saving was successful

          // --- LOCATION LOGIC INJECTION ---
          // Determine if it's their very first expense (for location prompt trigger)
          if (!localStorage.getItem('finance_loc_enabled')) {
            const firstExpQ = query(collection(db, 'users', user.uid, 'expenses'), limit(1));
            const firstExpSnap = await getDocs(firstExpQ);

            // The logic runs AFTER saving, so if snap.size === 1, it might be the one we JUST saved.
            // A size of 1 means this is their very first expense ever recorded.
            if (firstExpSnap.size <= 1) {
              setTimeout(() => {
                fetchLocation(true);
              }, 1500);
            }
          }
          // ---------------------------------

          setFormKey(prev => prev + 1);
          setStatus('success');

          // Async DB increment - fire and forget
          if (user) {
            incrementCategoryUsageByName(expenseData.categoria, user.uid).catch(e => console.error("Increment error:", e));
            incrementCurrencyUsageByCode(expenseData.moneda, user.uid).catch(e => console.error("Curr Increment error:", e));
            incrementPaymentTypeUsageByName(expenseData.tipoPago, user.uid).catch(e => console.error("Pay Increment error:", e));
          }
          success = true;
        } catch (error) {
          attempts++;
          if (attempts < maxAttempts) {
            setStatus('retrying');
            await delay(2000);
          } else {
            console.error("Final transaction failure: ", error);
          }
        }
      }

      if (success) {
        setStatus('success');
        // Auto-attempt to flush any previous pending queue now that we're confirmed online
        if (pendingExpenses.length > 0) {
          syncPendingExpenses(false);
        }
      } else {
        // Save offline
        const newPending = [...pendingExpenses, fullData];
        setPendingExpenses(newPending);
        localStorage.setItem('finance_pending_expenses', JSON.stringify(newPending));
        setStatus('offline-saved');
      }

      setFormKey(prev => prev + 1);
    } catch (error) {
      console.error('Fatal outer Error: ', error);
      setStatus('error');
    } finally {
      setLoading(false);
      setTimeout(() => setStatus(null), 4000);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('finance_offline_user');
    signOut(auth).catch(console.error);
  };

  // --- OFFLINE ARCHITECTURE REFACTORING ---
  // If auth has not resolved yet, we default to the Home (ExpenseForm) to unblock the UI.
  const resolvedView = !authReady && currentView !== 'home' ? 'home' : currentView;

  // Only redirect to login once Firebase definitively confirms there is no user cached.
  if (authReady && !user) {
    return <LoginScreen />;
  }

  return (
    <div className="app-shell">
      <div className="background-glow"></div>

      <div className="app-right-column">
        {/* GLOBAL TOP BAR */}
        <header className="app-topbar glass-panel">
          <div
            className="user-profile interactive-avatar"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setShowSettingsModal(false);
              setShowProfileModal(true);
            }}
          >
            {user?.photoURL && !profileImgError ? (
              <img
                src={user.photoURL}
                alt="Profile"
                className="user-avatar"
                referrerPolicy="no-referrer"
                onError={() => setProfileImgError(true)}
              />
            ) : (
              <div className="user-avatar-fallback">
                {user?.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
              </div>
            )}
            <div className="user-greeting">
              <span className="greeting-text">{t('hello')}</span>
              <span className="user-name">{user?.displayName ? user.displayName.split(' ')[0] : 'User'}</span>
            </div>
          </div>

          <button
            className="icon-btn-minimal"
            onClick={() => {
              setShowProfileModal(false);
              setShowSettingsModal(true);
            }}
            title={t('settings_title')}
          >
            <LayoutGrid size={22} strokeWidth={2.5} />
          </button>
        </header>



        {/* DYNAMIC SCROLLABLE CONTENT */}
        <main className="app-main-content" style={{ position: 'relative', overflow: 'hidden' }}>

          {/* HOME */}
          <div className={`view-slot ${resolvedView === 'home' ? 'view-active' : 'view-hidden'}`}>
            <ExpenseForm 
              userId={user?.uid} 
              key={formKey} 
              onSubmit={handleSubmit} 
              loading={loading} 
              location={currentLocation}
              isWalletMode={!!selectedWallet}
              walletSlot={
                wallets && wallets.length > 0 ? (
                  <WalletSelector
                    wallets={wallets}
                    selected={selectedWallet}
                    onChange={setSelectedWallet}
                    userProfile={userProfile}
                  />
                ) : null
              }
            />
          </div>

          {/* DASHBOARD */}
          <div className={`view-slot ${resolvedView === 'dashboard' ? 'view-active' : 'view-hidden'} ${animatingView?.view === 'dashboard' ? animatingView.direction : ''}`}>
            <ErrorBoundary fallbackMessage="Error cargando esta sección">
              <Suspense fallback={<div className="page--scrollable"><DashboardSkeleton /></div>}>
                <DashboardContainer
                  userId={user?.uid}
                  onClose={() => navigateTo('home')}
                  onNavigateTrips={() => navigateTo('trips')}
                  onInlineVisibilityChange={setIsInlineTripsVisible}
                  userProfile={userProfile}
                  selectedWallet={selectedWallet}
                />
                <div
                  className={`trips-floating-pill trips-only-mobile ${isInlineTripsVisible ? 'hidden-scroll' : 'pop-in'}`}
                  onPointerDown={() => navigateTo('trips')}
                >
                  <Plane size={24} />
                </div>
              </Suspense>
            </ErrorBoundary>
          </div>

          {/* ACTIVITY */}
          <div className={`view-slot ${resolvedView === 'activity' ? 'view-active' : 'view-hidden'} ${animatingView?.view === 'activity' ? animatingView.direction : ''}`}>
            <ErrorBoundary fallbackMessage="Error cargando esta sección">
              <Suspense fallback={<div className="page--scrollable"><ActivitySkeleton /></div>}>
                <ActivityView 
                  userId={user?.uid} 
                  userProfile={userProfile} 
                  selectedWallet={selectedWallet}
                />
              </Suspense>
            </ErrorBoundary>
          </div>

          {/* TRIPS */}
          <div className={`view-slot ${resolvedView === 'trips' ? 'view-active' : 'view-hidden'} ${animatingView?.view === 'trips' ? animatingView.direction : ''}`}>
            <ErrorBoundary fallbackMessage="Error cargando esta sección">
              <Suspense fallback={<div className="toast pop-in">{t('loading')}</div>}>
                <TripsView userId={user?.uid} />
              </Suspense>
            </ErrorBoundary>
          </div>

          {/* Global Modals & Toasts */}
          {showSettingsModal && <SettingsModal userId={user?.uid} onClose={() => setShowSettingsModal(false)} />}
          {showProfileModal && <UserProfileModal userId={user?.uid} onClose={() => setShowProfileModal(false)} />}

          {emojis.map(e => (
            <div key={e.id} className="floating-emoji" style={{ left: e.startX, animationDuration: `${e.duration}ms` }}>
              💲
            </div>
          ))}
        </main>
      </div>

      {/* OFFLINE QUEUE OVERLAY */}
      {(pendingCount > 0 || syncedOfflineItems.length > 0) && (
        isOfflineMinimized && pendingCount > 0 && syncedOfflineItems.length === 0 ? (
          <div className="offline-fab pop-in" onClick={() => setIsOfflineMinimized(false)}>
            <CloudOff size={24} />
            <div className="offline-fab-badge">{pendingCount}</div>
          </div>
        ) : (
          <div className="pending-queue glass-panel pop-in">
            {syncedOfflineItems.length > 0 ? (
              <div className="sync-success-state">
                <div className="sync-success-icon">
                  <CheckCircle size={32} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#81c784' }}>
                  {t('queue_sync_complete') || 'Sync Complete!'}
                </h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {t('queue_synced_desc') || 'The following offline expenses were successfully saved to the server:'}
                </p>
                <div className="pending-list" style={{ width: '100%', maxHeight: '40vh', marginTop: '8px' }}>
                  {syncedOfflineItems.map((exp, idx) => (
                    <div key={idx} className="pending-item" style={{ opacity: 0.8 }}>
                      <div className="pending-item-main">
                        <span className="pending-cat">{exp.categoria || 'Expense'}</span>
                        <span className="pending-date">{exp.date}</span>
                      </div>
                      <span className="pending-amt" style={{ color: 'var(--text-secondary)' }}>
                        {exp.moneda} {Number(exp.montoTotal).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => setSyncedOfflineItems([])}
                  className="sync-btn"
                  style={{ background: 'rgba(76, 175, 80, 0.2)', borderColor: 'rgba(76, 175, 80, 0.5)' }}
                >
                  {t('queue_dismiss') || 'Dismiss'}
                </button>
              </div>
            ) : (
              <>
                <div className="pending-queue-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="pending-count">{pendingCount}</span> {t('queue_pending') || 'Gastos pendientes sin conexión.'}
                  </div>
                  <button className="offline-minimize-btn" onClick={() => setIsOfflineMinimized(true)}>
                    <Minus size={18} />
                  </button>
                </div>
                <div className="pending-list">
                  {pendingExpenses.map((exp, idx) => (
                    <div key={idx} className="pending-item" style={{ alignItems: 'center' }}>
                      <div className="pending-item-main">
                        <span className="pending-cat">{exp.categoria || 'Expense'}</span>
                        <span className="pending-date">{exp.date}</span>
                      </div>
                      <span className="pending-amt" style={{ marginRight: '8px' }}>
                        {exp.moneda} {Number(exp.montoTotal).toLocaleString()}
                      </span>
                      <div
                        className="pending-delete-btn"
                        onClick={() => setDeleteConfirmIdx(idx)}
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => syncPendingExpenses(true)}
                  disabled={syncing || !isOnline}
                  className="sync-btn"
                >
                  {syncing ? (t('queue_syncing') || 'Sincronizando...') : (isOnline ? (t('queue_sync_btn') || 'Sync Now') : 'Offline')}
                </button>
              </>
            )}
          </div>
        )
      )}

      {deleteConfirmIdx !== null && (
        <div className="modal-overlay pop-in" style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '320px', height: 'auto', textAlign: 'center', padding: '24px' }}>
            <div style={{ color: '#ef4444', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
              <Trash2 size={42} />
            </div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.25rem', color: 'white', fontWeight: 700 }}>¿Eliminar gasto?</h3>
            <p style={{ margin: '0 0 24px 0', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.5 }}>
              {t('queue_delete_warn') || '⚠️ Eliminar un gasto pendiente lo cancela para siempre.'}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={() => setDeleteConfirmIdx(null)}
                style={{ padding: '12px 20px', borderRadius: '12px', background: 'rgba(255,255,255,0.08)', color: 'white', fontWeight: 600, flex: 1 }}
              >
                Cancelar
              </button>
              <button
                onClick={() => { handleDeletePending(deleteConfirmIdx); setDeleteConfirmIdx(null); }}
                style={{ padding: '12px 20px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.9)', color: 'white', fontWeight: 600, flex: 1, boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)' }}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOASTS OUTSIDE MAIN CONTENT */}
      {status === 'saving' && <div className="toast pop-in">{t('status_saving')}</div>}
      {status === 'offline-saved' && (
        <div className="toast offline-saved pop-in" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '16px 20px', background: 'var(--bg-card)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid rgba(139, 92, 246, 0.5)', borderRadius: '24px', boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)' }}>
          <div style={{ background: 'rgba(139, 92, 246, 0.2)', padding: '10px', borderRadius: '12px', display: 'flex' }}>
            <CloudOff size={24} style={{ color: '#a78bfa' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
            <span style={{ fontWeight: 700, fontSize: '1rem', color: 'white', letterSpacing: '-0.01em', marginBottom: '2px' }}>Guardado sin conexión</span>
            <span style={{ fontWeight: 500, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>A la espera de internet...</span>
          </div>
        </div>
      )}
      {status === 'success' && <div className="toast success pop-in">{t('status_success')}</div>}
      {status === 'sync-success' && <div className="toast success pop-in">{t('status_sync_success')}</div>}
      {status === 'error' && <div className="toast error pop-in">{t('status_error')}</div>}
      {status === 'retrying' && <div className="toast warning pop-in">Reconnecting... Syncing data.</div>}
      {status === 'welcome-new' && <div className="toast welcome-new pop-in">{t('status_welcome_new')}</div>}
      {status === 'welcome-back' && <div className="toast welcome-back pop-in">{t('status_welcome_back')}</div>}

      {/* DESKTOP SIDEBAR / MOBILE BOTTOM BAR */}
      <nav className="app-navbar glass-panel">
        <button
          className={`nav-item ${resolvedView === 'home' ? 'active' : ''}`}
          onPointerDown={() => handleNavClick('home')}
        >
          <Home size={24} />
          <span style={{ textTransform: 'capitalize' }}>{t('home') || 'Inicio'}</span>
        </button>
        <button
          className={`nav-item ${resolvedView === 'dashboard' ? 'active' : ''}`}
          onPointerDown={() => handleNavClick('dashboard')}
        >
          <PieChart size={24} />
          <span style={{ textTransform: 'capitalize' }}>{t('dashboard')}</span>
        </button>
        <button
          className={`nav-item trips-only ${resolvedView === 'trips' ? 'active' : ''}`}
          onPointerDown={() => handleNavClick('trips')}
        >
          <Plane size={24} />
          <span style={{ textTransform: 'capitalize' }}>{t('trips')}</span>
        </button>
        <button
          className={`nav-item ${resolvedView === 'activity' ? 'active' : ''}`}
          onPointerDown={() => handleNavClick('activity')}
        >
          <List size={24} />
          <span style={{ textTransform: 'capitalize' }}>{t('activity') || 'Actividad'}</span>
        </button>
      </nav>
    </div>
  );
}

export default App
