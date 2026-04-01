import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../firebase';
import { addMonthsToDateString } from '../utils/dateUtils';

export const useExpenses = (userId, monthsLimit = null) => {
    const [expenses, setExpenses] = useState([]);
    const [activeLoans, setActiveLoans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let unsubscribeSnapshot = null;
        let unsubscribeLoansSnapshot = null;

        if (!userId) {
            setExpenses([]);
            setActiveLoans([]);
            setLoading(false);
            return;
        }

        // According to the rules: match /users/{userId}/expenses/{expenseId}
        const expensesRef = collection(db, `users/${userId}/expenses`);

        let q;
        if (monthsLimit !== null) {
            const limitDate = new Date();
            limitDate.setMonth(limitDate.getMonth() - monthsLimit);
            const cutoffDate = limitDate.toISOString().split('T')[0];
            q = query(expensesRef, where('date', '>=', cutoffDate));
        } else {
            q = query(expensesRef);
        }

        unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
            const exps = [];
            const subsToProject = [];

            // Limit minimum projection boundary to the current real world month
            const now = new Date();
            let maxDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

            snapshot.forEach((doc) => {
                const data = doc.data();

                // --- Legacy Shared Expense Patch ---
                if (data.gastoCompartido === 'Yes' && data.gastoCompartidoDetalle && data.gastoCompartidoDetalle.miGasto && !data.montoTotalTicket) {
                    data.montoTotalTicket = data.montoTotal;
                    data.montoTotal = data.gastoCompartidoDetalle.miGasto;
                }

                const cuotas = data.cuotas ? parseInt(data.cuotas, 10) : 1;

                if (data.isSubscription) {
                    subsToProject.push({ id: doc.id, ...data });
                    if (data.date > maxDateStr) maxDateStr = data.date;
                } else if (cuotas > 1) {
                    const baseMonto = data.montoTotal / cuotas;
                    const baseTicket = data.montoTotalTicket ? data.montoTotalTicket / cuotas : null;
                    const baseDevolver = data.gastoCompartidoDetalle?.montoADevolver ? data.gastoCompartidoDetalle.montoADevolver / cuotas : null;
                    const baseMiGasto = data.gastoCompartidoDetalle?.miGasto ? data.gastoCompartidoDetalle.miGasto / cuotas : null;

                    for (let i = 0; i < cuotas; i++) {
                        const calculatedDate = addMonthsToDateString(data.date, i + 1);

                        const installmentData = { ...data };
                        if (baseTicket) installmentData.montoTotalTicket = baseTicket;
                        if (installmentData.gastoCompartidoDetalle) {
                            installmentData.gastoCompartidoDetalle = {
                                ...installmentData.gastoCompartidoDetalle,
                                montoADevolver: baseDevolver,
                                miGasto: baseMiGasto
                            };
                        }

                        exps.push({
                            ...installmentData,
                            id: `${doc.id}-cuota-${i + 1}`,
                            originalId: doc.id,
                            montoTotal: baseMonto,
                            date: calculatedDate,
                            originalDate: data.date,
                            installment: { current: i + 1, total: cuotas }
                        });
                        if (calculatedDate > maxDateStr) maxDateStr = calculatedDate;
                    }
                } else {
                    exps.push({ id: doc.id, ...data });
                    if (data.date > maxDateStr) maxDateStr = data.date;
                }
            });

            // Pass 2: Project Subscriptions up to maxDateStr
            const maxYearMonth = maxDateStr.substring(0, 7); // YYYY-MM

            subsToProject.forEach(sub => {
                let monthOffset = 0;
                let keepProjecting = true;

                while (keepProjecting) {
                    const projectedDate = addMonthsToDateString(sub.date, monthOffset);
                    const projectedYearMonth = projectedDate.substring(0, 7);

                    if (projectedYearMonth > maxYearMonth) break;
                    if (sub.subscriptionExpiry && projectedYearMonth >= sub.subscriptionExpiry.substring(0, 7)) break;

                    const isSkipped = sub.deletedProjections && sub.deletedProjections.includes(projectedYearMonth);

                    if (!isSkipped) {
                        exps.push({
                            ...sub,
                            id: monthOffset === 0 ? sub.id : `${sub.id}-proj-${monthOffset}`,
                            originalId: sub.id,
                            date: projectedDate,
                            isProjected: monthOffset > 0,
                            monthsForward: monthOffset
                        });
                    }

                    const freq = sub.subscriptionFrequency || 'monthly';
                    if (freq === 'annual') {
                        monthOffset += 12;
                    } else {
                        monthOffset += 1;
                    }
                }
            });

            exps.sort((a, b) => {
                if (a.date !== b.date) return b.date.localeCompare(a.date);
                if (a.time && b.time) return b.time.localeCompare(a.time);
                return 0;
            });

            setExpenses(exps);
            setLoading(false);
        }, (err) => {
            console.error("Error fetching expenses: ", err);
            setError(err);
            setLoading(false);
        });

        // --- LOANS SNAPSHOT ---
        const loansRef = collection(db, `users/${userId}/loans`);
        unsubscribeLoansSnapshot = onSnapshot(query(loansRef), (snapshot) => {
            const loans = [];
            snapshot.forEach((doc) => {
                loans.push({ id: doc.id, ...doc.data() });
            });
            // Local filter to bypass composite index requirement
            const active = loans.filter(l => !l.repaid);
            // Sort by date created (oldest first or newest first, let's say newest)
            active.sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
            setActiveLoans(active);
        }, (err) => {
            console.error("Error fetching loans: ", err);
        });

        return () => {
            if (unsubscribeSnapshot) unsubscribeSnapshot();
            if (unsubscribeLoansSnapshot) unsubscribeLoansSnapshot();
        };
    }, [userId, monthsLimit]);

    return { expenses, activeLoans, loading, error };
};
