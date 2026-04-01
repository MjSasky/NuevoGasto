import React, { useState, useEffect } from 'react';

const PeriodScroller = ({ label, direction }) => {
    const [prevLabel, setPrevLabel] = useState(null);
    const [currentLabel, setCurrentLabel] = useState(label);
    const [animating, setAnimating] = useState(false);
    const [animDir, setAnimDir] = useState('');

    // We expect direction to be 'left' or 'right' indicating motion direction (or button pressed)
    // If direction is 'right', user pressed next, meaning it slides leftwards.

    useEffect(() => {
        if (label !== currentLabel) {
            setTimeout(() => {
                setAnimDir(direction);
                setPrevLabel(currentLabel);
                setCurrentLabel(label);
                setAnimating(true);
            }, 0);
            const timer = setTimeout(() => {
                setAnimating(false);
                setPrevLabel(null);
            }, 300); // match CSS duration
            return () => clearTimeout(timer);
        }
    }, [label, currentLabel, direction]);

    const enterClass = animating ? (animDir === 'slide-enter-right' ? 'slide-enter-label-right' : 'slide-enter-label-left') : '';
    const exitClass = animating ? (animDir === 'slide-enter-right' ? 'slide-exit-label-right' : 'slide-exit-label-left') : '';

    return (
        <div className="period-label-container">
            {animating && prevLabel && (
                <div className={`period-label-slide ${exitClass}`}>
                    {prevLabel}
                </div>
            )}
            <div key={label} className={`period-label-slide ${enterClass}`}>
                {label}
            </div>
        </div>
    );
};

export default PeriodScroller;
