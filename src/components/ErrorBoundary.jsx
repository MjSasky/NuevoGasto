import { Component } from 'react';

export class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error('ErrorBoundary caught:', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="app-error">
                    <p>⚠️</p>
                    <p>{this.props.fallbackMessage || 'Algo salió mal'}</p>
                    <button onPointerDown={() => window.location.reload()}>
                        Reiniciar
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}
