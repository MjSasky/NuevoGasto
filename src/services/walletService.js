import { collection, doc, addDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

export const getWalletsQuery = (userId) => {
  return query(collection(db, 'users', userId, 'wallets'));
};

export const addWallet = async (name, userId, existingWallets, color = null) => {
  const walletsRef = collection(db, 'users', userId, 'wallets');
  const order = existingWallets ? existingWallets.length : 0;
  
  const walletData = {
    name,
    createdAt: serverTimestamp(),
    order
  };
  
  if (color) {
    walletData.color = color;
  }
  
  return await addDoc(walletsRef, walletData);
};

export const updateWallet = async (walletId, newName, oldName, userId, newColor) => {
  const walletRef = doc(db, 'users', userId, 'wallets', walletId);
  const updateData = { name: newName };
  if (newColor !== undefined) {
    updateData.color = newColor;
  }
  await updateDoc(walletRef, updateData);

  // Cascade the name to walletExpenses
  if (newName !== oldName) {
    const expensesQuery = query(
      collection(db, 'users', userId, 'walletExpenses'),
      where('walletId', '==', walletId)
    );
    const expensesSnap = await getDocs(expensesQuery);
    
    // Batch update since we might have many expenses
    const BATCH_LIMIT = 499;
    const expenseDocs = expensesSnap.docs;
    
    for (let i = 0; i < expenseDocs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      const chunk = expenseDocs.slice(i, i + BATCH_LIMIT);
      
      chunk.forEach(expenseDoc => {
        batch.update(expenseDoc.ref, { walletName: newName });
      });
      
      await batch.commit();
    }
  }
};

export const deleteWallet = async (walletId, userId) => {
  const expensesQuery = query(
    collection(db, 'users', userId, 'walletExpenses'),
    where('walletId', '==', walletId)
  );
  
  const expensesSnap = await getDocs(expensesQuery);
  const refsToDelete = expensesSnap.docs.map(d => d.ref);
  
  // Include the wallet document itself
  const walletRef = doc(db, 'users', userId, 'wallets', walletId);
  refsToDelete.push(walletRef);

  const BATCH_LIMIT = 499;
  for (let i = 0; i < refsToDelete.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const chunk = refsToDelete.slice(i, i + BATCH_LIMIT);
    
    chunk.forEach(ref => {
      batch.delete(ref);
    });
    
    await batch.commit();
  }
};

export const updateWalletExpense = async (userId, expenseId, expenseData) => {
  const expenseRef = doc(db, 'users', userId, 'walletExpenses', expenseId);
  await updateDoc(expenseRef, {
    montoTotal: expenseData.montoTotal,
    moneda: expenseData.moneda,
    categoria: expenseData.categoria,
    tipoPago: expenseData.tipoPago,
    nota: expenseData.nota || '',
    date: expenseData.date,
    time: expenseData.time,
    gastoCompartido: 'No',
    cuotas: 1,
    walletId: expenseData.walletId,
    walletName: expenseData.walletName,
    createdAt: expenseData.createdAt,
    ...(expenseData.location ? { location: expenseData.location } : {})
  });
};

export const deleteWalletExpense = async (userId, expenseId) => {
  const expenseRef = doc(db, 'users', userId, 'walletExpenses', expenseId);
  await deleteDoc(expenseRef);
};
