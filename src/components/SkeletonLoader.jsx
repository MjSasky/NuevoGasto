import React from 'react';
import './SkeletonLoader.css';

export const ActivitySkeleton = () => {
    return (
        <div className="skeleton-container">
            {/* Filter buttons skeleton header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div className="skeleton-line short" style={{ height: '24px', width: '30%' }}></div>
                <div className="skeleton-circle" style={{ width: '36px', height: '36px', borderRadius: '12px' }}></div>
            </div>

            {/* List items */}
            {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="skeleton-item">
                    <div className="skeleton-circle"></div>
                    <div className="skeleton-text-block">
                        <div className="skeleton-line medium"></div>
                        <div className="skeleton-line short"></div>
                    </div>
                    <div className="skeleton-amount"></div>
                </div>
            ))}
        </div>
    );
};

export const DashboardSkeleton = () => {
    return (
        <div className="skeleton-dashboard">
            {/* Scroller UI Skeleton */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
                <div className="skeleton-circle" style={{ width: '36px', height: '36px', borderRadius: '50%' }}></div>
                <div className="skeleton-line" style={{ width: '120px', height: '24px', borderRadius: '12px' }}></div>
                <div className="skeleton-circle" style={{ width: '36px', height: '36px', borderRadius: '50%' }}></div>
            </div>

            {/* Metrics */}
            <div className="skeleton-metric-grid">
                {[1, 2, 3].map(i => (
                    <div key={i} className="skeleton-metric-card">
                        <div className="skeleton-line" style={{ width: '50%' }}></div>
                        <div className="skeleton-line" style={{ width: '80%', height: '32px' }}></div>
                        <div className="skeleton-line" style={{ width: '30%' }}></div>
                    </div>
                ))}
            </div>

            {/* Chart Area */}
            <div className="skeleton-chart-card">
                <div className="skeleton-line" style={{ width: '30%', height: '20px' }}></div>
                <div className="skeleton-chart-content">
                    {/* Simulated vertical bars */}
                    {[1, 2, 3, 4, 5, 6, 7].map((b, idx) => (
                        <div key={idx} className="skeleton-bar" style={{ height: `${20 + Math.random() * 80}%` }}></div>
                    ))}
                </div>
            </div>

            {/* List Area */}
            <div className="skeleton-chart-card" style={{ height: 'auto' }}>
                <div className="skeleton-line" style={{ width: '40%', height: '20px', marginBottom: '16px' }}></div>
                {[1, 2, 3].map(i => (
                    <div key={`list-${i}`} style={{ display: 'flex', gap: '16px', marginBottom: '16px', alignItems: 'center' }}>
                        <div className="skeleton-circle" style={{ width: '30px', height: '30px' }}></div>
                        <div className="skeleton-text-block">
                            <div className="skeleton-line" style={{ width: '60%' }}></div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
