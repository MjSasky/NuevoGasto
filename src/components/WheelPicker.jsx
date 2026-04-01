import { useRef, useEffect } from 'react';

export const WheelPicker = ({ value, onChange, max = 28, height = 120, itemHeight = 40 }) => {
    const containerRef = useRef(null);
    const days = Array.from({ length: max }, (_, i) => i + 1);

    const handleScroll = (e) => {
        const scrollTop = e.target.scrollTop;
        const selectedIndex = Math.round(scrollTop / itemHeight);
        const newValue = days[selectedIndex];
        if (newValue && newValue !== value) {
            onChange(newValue);
        }
    };

    useEffect(() => {
        if (containerRef.current) {
            if (Math.round(containerRef.current.scrollTop / itemHeight) !== (value - 1)) {
                containerRef.current.scrollTop = (value - 1) * itemHeight;
            }
        }
    }, [value]);

    return (
        <div style={{ position: 'relative', height: `${height}px`, overflow: 'hidden', background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
            <div style={{ position: 'absolute', top: `${height / 2 - itemHeight / 2}px`, left: 0, right: 0, height: `${itemHeight}px`, borderTop: '2px solid var(--primary-violet)', borderBottom: '2px solid var(--primary-violet)', pointerEvents: 'none', background: 'var(--primary-violet)', opacity: 0.1 }}></div>
            <div
                ref={containerRef}
                onScroll={handleScroll}
                style={{ height: `${height}px`, overflowY: 'auto', scrollSnapType: 'y mandatory', scrollbarWidth: 'none', msOverflowStyle: 'none', padding: `${height / 2 - itemHeight / 2}px 0` }}
            >
                <style>{`.wheel-picker::-webkit-scrollbar { display: none; }`}</style>
                <div className="wheel-picker">
                    {days.map(d => (
                        <div
                            key={d}
                            style={{ height: `${itemHeight}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: d === value ? '22px' : '16px', fontWeight: d === value ? 'bold' : 'normal', color: d === value ? 'var(--text-primary)' : 'var(--text-secondary)', scrollSnapAlign: 'center', transition: 'all 0.2s', cursor: 'pointer' }}
                            onClick={() => {
                                onChange(d);
                                containerRef.current.scrollTo({ top: (d - 1) * itemHeight, behavior: 'smooth' });
                            }}
                        >
                            {d}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
