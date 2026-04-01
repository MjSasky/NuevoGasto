import React from 'react';

export function AppErrorScreen({ onRetry }) {
    return (
        <div className="app-error">
            <div style={{ fontSize: '2.5rem' }}>📡</div>
            <h2>Sin conexión</h2>
            <p>No se pudo conectar después de varios intentos.</p>
            <button className="btn-primary" onPointerDown={onRetry}>
                Reintentar
            </button>
        </div>
    );
}
