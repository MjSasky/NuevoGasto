import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import './DateRangePicker.css';

const DateRangePicker = ({ startDate, endDate, onDateChange }) => {
    const { language, t } = useLanguage();

    // Default to the start date's month, or current month
    const [currentDate, setCurrentDate] = useState(() => {
        if (startDate) {
            return new Date(startDate + 'T12:00:00');
        }
        return new Date();
    });

    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    const monthName = new Intl.DateTimeFormat(language || 'es-AR', { month: 'long' }).format(currentDate);
    const capitalizedMonthName = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const prevMonth = () => {
        setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
    };

    const nextMonth = () => {
        setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
    };

    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const getFirstDayOfMonth = (year, month) => {
        let d = new Date(year, month, 1).getDay();
        return d === 0 ? 6 : d - 1; // Map Sun(0)->6, Mon(1)->0, etc
    };

    const daysInMonth = getDaysInMonth(currentYear, currentMonth);
    const firstDay = getFirstDayOfMonth(currentYear, currentMonth);

    const days = [];
    for (let i = 0; i < firstDay; i++) {
        days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(new Date(currentYear, currentMonth, i));
    }

    const startStr = startDate ? startDate : null;
    const endStr = endDate ? endDate : null;

    const handleDayClick = (day) => {
        if (!day) return;

        const y = day.getFullYear();
        const m = String(day.getMonth() + 1).padStart(2, '0');
        const d = String(day.getDate()).padStart(2, '0');
        const dayStrLocal = `${y}-${m}-${d}`;

        if (!startStr || (startStr && endStr)) {
            // New selection
            onDateChange(dayStrLocal, '');
        } else if (startStr && !endStr) {
            if (dayStrLocal < startStr) {
                // Clicked before start date, so make it the start date
                onDateChange(dayStrLocal, '');
            } else {
                // Clicked after start date, set as end date
                onDateChange(startStr, dayStrLocal);
            }
        }
    };

    const isDateSelected = (dayStr) => {
        return dayStr === startStr || dayStr === endStr;
    };

    const isDateInRange = (dayStr) => {
        if (!startStr || !endStr) return false;
        return dayStr > startStr && dayStr < endStr;
    };

    const getDayStr = (day) => {
        if (!day) return null;
        const y = day.getFullYear();
        const m = String(day.getMonth() + 1).padStart(2, '0');
        const d = String(day.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const weekdays = useMemo(() => {
        const generatedDays = [];
        for (let i = 0; i < 7; i++) {
            generatedDays.push(new Intl.DateTimeFormat(language || 'es-AR', { weekday: 'short' }).format(new Date(2023, 0, 2 + i))); // 2023-01-02 was Monday
        }
        return generatedDays;
    }, [language]);

    const formatDisplayDate = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr + 'T12:00:00');
        const locale = language || 'es-AR';
        const isEnglish = locale.startsWith('en');

        const day = d.getDate();
        let monthStr = new Intl.DateTimeFormat(locale, { month: 'short' }).format(d).replace(/\./g, '');
        const year = d.getFullYear();

        if (isEnglish) {
            monthStr = monthStr.charAt(0).toUpperCase() + monthStr.slice(1);
            return `${monthStr} ${day}, ${year}`;
        } else {
            monthStr = monthStr.toLowerCase();
            return `${day} ${monthStr}, ${year}`;
        }
    };

    return (
        <div className="date-range-picker">
            <div className="drp-selected-dates">
                <div className="drp-date-box">
                    <Calendar size={16} />
                    <span>{startStr ? formatDisplayDate(startStr) : (t('trips_from') || 'Desde')}</span>
                </div>
                <div className="drp-arrow">→</div>
                <div className="drp-date-box">
                    <Calendar size={16} style={{ opacity: endStr ? 1 : 0.5 }} />
                    <span style={{ opacity: endStr ? 1 : 0.5 }}>{endStr ? formatDisplayDate(endStr) : (t('trips_to') || 'Hasta')}</span>
                </div>
            </div>

            <div className="drp-calendar-container">
                <div className="drp-header">
                    <span className="drp-month-year">{capitalizedMonthName} {currentYear}</span>
                    <div className="drp-nav">
                        <button type="button" onClick={() => prevMonth()} className="drp-nav-btn"><ChevronLeft size={20} /></button>
                        <button type="button" onClick={() => nextMonth()} className="drp-nav-btn"><ChevronRight size={20} /></button>
                    </div>
                </div>

                <div className="drp-weekdays">
                    {weekdays.map((wd, i) => (
                        <div key={i} className="drp-weekday">{wd.charAt(0).toUpperCase() + wd.slice(1, 3)}</div>
                    ))}
                </div>

                <div className="drp-days">
                    {days.map((day, i) => {
                        const dayStr = getDayStr(day);
                        const selected = dayStr ? isDateSelected(dayStr) : false;
                        const inRange = dayStr ? isDateInRange(dayStr) : false;
                        const start = dayStr === startStr;
                        const end = dayStr === endStr;
                        const singleDaySelection = startStr && endStr && startStr === endStr;

                        const currentDateObj = new Date();
                        const isToday = dayStr === `${currentDateObj.getFullYear()}-${String(currentDateObj.getMonth() + 1).padStart(2, '0')}-${String(currentDateObj.getDate()).padStart(2, '0')}`;

                        let className = "drp-day-cell";
                        if (!day) className += " empty";
                        else {
                            if (isToday) className += " today";
                            if (selected) className += " selected";
                            if (inRange) className += " in-range";
                            if (start && endStr && !singleDaySelection) className += " range-start";
                            if (end && startStr && !singleDaySelection) className += " range-end";
                        }

                        return (
                            <div key={i} className={className} onClick={() => handleDayClick(day)}>
                                {day ? <div className="drp-day-number">{day.getDate()}</div> : ''}
                            </div>
                        );
                    })}
                </div>

                <div className="drp-footer">
                    <button type="button" className="drp-reset-btn" onClick={() => onDateChange('', '')}>
                        {t('reset') || 'Limpiar'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DateRangePicker;
