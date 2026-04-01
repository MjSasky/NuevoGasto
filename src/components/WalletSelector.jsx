import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import './WalletSelector.css';

export default function WalletSelector({ wallets, selected, onChange, userProfile }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  if (!wallets || wallets.length === 0) return null;

  return (
    <div className="wallet-selector glass-panel" ref={dropdownRef}>
      <button
        className="wallet-selector-trigger"
        onPointerDown={(e) => {
           e.preventDefault();
           e.stopPropagation();
           setOpen(!open);
        }}
        type="button"
      >
        <span className="wallet-dot" style={{ background: selected ? (selected?.color || '#a78bfa') : (userProfile?.personalWalletColor || '#22c55e') }} />
        <span style={{flex: 1, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
          {selected?.name || userProfile?.personalWalletName || t('wallet_personal')}
        </span>
        <ChevronDown size={14} className={open ? 'rotated' : ''} />
      </button>

      {open && (
        <div className="wallet-dropdown">
          {/* Personal siempre primero */}
          <div
            className={`wallet-option ${!selected ? 'active' : ''}`}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); onChange(null); setOpen(false); }}
            style={{ touchAction: 'manipulation' }}
          >
            <span className="wallet-dot green" style={{ background: userProfile?.personalWalletColor || '#22c55e' }} />
            <span>{userProfile?.personalWalletName || t('wallet_personal')}</span>
            <span className="wallet-badge">{t('wallet_default')}</span>
          </div>

          {wallets.map(wallet => (
            <div
              key={wallet.id}
              className={`wallet-option ${selected?.id === wallet.id ? 'active' : ''}`}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); onChange(wallet); setOpen(false); }}
              style={{ touchAction: 'manipulation' }}
            >
              <span className="wallet-dot purple" style={{ background: wallet.color || '#a78bfa' }} />
              <span>{wallet.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
