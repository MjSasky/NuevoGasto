export const getAccountingMonthRange = (dateObj, monthStartDay) => {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth();
    const day = dateObj.getDate();

    let startYear = year;
    let startMonth = month;

    // If current day is before the start day, we effectively belong to the previous month's cycle
    if (day < monthStartDay) {
        startMonth -= 1;
        if (startMonth < 0) {
            startMonth = 11;
            startYear -= 1;
        }
    }

    const start = new Date(startYear, startMonth, monthStartDay, 0, 0, 0, 0);

    let endMonth = startMonth + 1;
    let endYear = startYear;
    if (endMonth > 11) {
        endMonth = 0;
        endYear += 1;
    }

    // If monthStartDay is 1, day 0 will effectively be the last day of the current month.
    let endDay = monthStartDay === 1 ? 0 : monthStartDay - 1;
    // Note: new Date(year, month, 0) gives the last day of previous month
    // So if monthStartDay=1, endDay=0, endMonth=startMonth+1 -> gives last day of startMonth.
    const end = new Date(endYear, endMonth, endDay, 23, 59, 59, 999);

    return { start, end };
};

export const isDateInRange = (dateStr, start, end) => {
    // Parse YYYY-MM-DD
    const d = new Date(`${dateStr}T12:00:00`);
    return d >= start && d <= end;
};

// Returns a readable label like "Mar 2026 (5 Mar - 4 Apr)"
export const formatMonthLabel = (startDate, endDate, locale = 'es-AR') => {
    // If the month is standard (1st to end of month), just return the month-year
    if (startDate.getDate() === 1) {
        return startDate.toLocaleString(locale, { month: 'long', year: 'numeric' });
    }

    // Otherwise return custom range
    const startStr = startDate.toLocaleString(locale, { month: 'short', day: 'numeric' });
    const endStr = endDate.toLocaleString(locale, { month: 'short', day: 'numeric', year: 'numeric' });

    return `${startStr} - ${endStr}`;
};

export const addMonthsToDateString = (dateStr, monthsToAdd) => {
    // dateStr is 'YYYY-MM-DD'
    const [year, month, day] = dateStr.split('-').map(Number);

    const d = new Date(year, month - 1 + monthsToAdd, day, 12, 0, 0);

    // Check if day changed due to month length differences 
    // e.g. Jan 31 + 1 month -> Mar 3 instead of Feb 28.
    const targetMonth = (month - 1 + monthsToAdd) % 12;
    const actualMonth = d.getMonth();

    if (actualMonth !== (targetMonth < 0 ? targetMonth + 12 : targetMonth)) {
        d.setDate(0); // Sets date to the last day of the target month
    }

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dStr = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dStr}`;
};
