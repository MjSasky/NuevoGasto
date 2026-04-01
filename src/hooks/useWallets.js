import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export function useWallets(userId) {
  const [wallets, setWallets] = useState([]);
  const [walletExpenses, setWalletExpenses] = useState([]);

  useEffect(() => {
    if (!userId) {
      setWallets([]);
      setWalletExpenses([]);
      return;
    }

    const walletsQ = query(
      collection(db, 'users', userId, 'wallets'),
      orderBy('order', 'asc')
    );
    const unsubWallets = onSnapshot(walletsQ, snap => {
      setWallets(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const expensesQ = query(
      collection(db, 'users', userId, 'walletExpenses'),
      orderBy('date', 'desc')
    );
    const unsubExpenses = onSnapshot(expensesQ, snap => {
      setWalletExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubWallets();
      unsubExpenses();
    };
  }, [userId]);

  return { wallets, walletExpenses };
}
