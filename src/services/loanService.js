import { db } from '../firebase';
import { collection, doc, writeBatch, serverTimestamp, setDoc } from 'firebase/firestore';

/**
 * Creates a loan and its mirror expense in the timeline atomically.
 */
export const createLoan = async (userId, formData) => {
    // 1. Create the mirror expense first to get its ID
    const expenseRef = doc(collection(db, 'users', userId, 'expenses'));
    const expensePayload = {
      montoTotal: formData.montoTotal,
      categoria: 'Préstamo',
      moneda: formData.moneda,
      tipoPago: formData.tipoPago,
      nota: formData.nota || '',
      date: formData.date,
      time: formData.time,
      createdAt: serverTimestamp(),
      gastoCompartido: 'No',
      cuotas: 1,
      isLoan: true,
      loanId: null,
      deudor: formData.deudor,
      fechaDevolucion: formData.fechaDevolucion,
    };

    // 2. Create the loan document
    const loanRef = doc(collection(db, 'users', userId, 'loans'));

    // 3. Use writeBatch for atomic operations
    const batch = writeBatch(db);
    batch.set(expenseRef, { ...expensePayload, loanId: loanRef.id });
    batch.set(loanRef, {
        montoTotal: formData.montoTotal,
        montoRestante: formData.montoTotal,
        moneda: formData.moneda,
        deudor: formData.deudor,
        fechaDevolucion: formData.fechaDevolucion,
        date: formData.date,
        time: formData.time,
        createdAt: serverTimestamp(),
        nota: formData.nota,
        expenseId: expenseRef.id,
        repaid: false,
        pagos: [],
    });

    await batch.commit();
    return loanRef.id;
};

/**
 * Registers a payment towards an active loan, generating a positive mirror expense in the timeline.
 */
export const registerPayment = async (userId, loan, montoPago) => {
    const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const nuevoRestante = loan.montoRestante - montoPago;
    const repaid = nuevoRestante <= 0;

    // Create return expense in timeline
    const paymentExpenseRef = doc(collection(db, 'users', userId, 'expenses'));

    const batch = writeBatch(db);

    // Positive expense (green) in timeline
    batch.set(paymentExpenseRef, {
        montoTotal: montoPago,
        isLoanPayment: true,
        loanId: loan.id,
        deudor: loan.deudor,
        moneda: loan.moneda,
        categoria: 'Préstamo',  // Hardcoded or use original category
        tipoPago: loan.tipoPago || 'Efectivo',
        date: today,
        time: new Date().toLocaleTimeString('en-US', { hour12: false }),
        createdAt: serverTimestamp(),
        nota: `Devolución de ${loan.deudor}`,
        gastoCompartido: 'No',
        cuotas: 1,
    });

    // Update loan document
    const loanRef = doc(db, 'users', userId, 'loans', loan.id);
    batch.update(loanRef, {
        montoRestante: Math.max(0, nuevoRestante),
        repaid,
        pagos: [...loan.pagos, {
            monto: montoPago,
            date: today,
            createdAt: new Date().toISOString(), // Fallback for immediate UI representation
            expenseId: paymentExpenseRef.id,
        }],
    });

    await batch.commit();
};

/**
 * Safely deletes a loan, its mirror expense, and all payment records associated with it. 
 * Supports chunking to bypass the 500 document limit per batch.
 */
export const deleteLoan = async (userId, loan) => {
    // Collect all DocumentReferences to delete
    const refsToDelete = [];

    // 1. The original Loan Document
    refsToDelete.push(doc(db, 'users', userId, 'loans', loan.id));

    // 2. The Mirror Expense Document
    if (loan.expenseId) {
        refsToDelete.push(doc(db, 'users', userId, 'expenses', loan.expenseId));
    }

    // 3. All Payment Expenses linked to this loan
    if (loan.pagos && Array.isArray(loan.pagos)) {
        for (const pago of loan.pagos) {
            if (pago.expenseId) {
                refsToDelete.push(doc(db, 'users', userId, 'expenses', pago.expenseId));
            }
        }
    }

    // Defensive execution: chunk the deletions to strict max 499 operations per batch.
    const CHUNK_SIZE = 499;
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
        const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(ref => {
            batch.delete(ref);
        });
        await batch.commit();
    }
};
