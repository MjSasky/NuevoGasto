import { useState } from "react";
import { useLanguage } from '../contexts/LanguageContext';

// ─── Utilities ────────────────────────────────────────────────────────────────

function openGoogleMaps(lat, lng) {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

    if (isIOS) {
        // Intenta abrir la app de Google Maps nativa exclusivamente en iOS PWA
        window.location.href = `comgooglemaps://?q=${lat},${lng}&zoom=15`;
    } else {
        // Android y desktop: URL web directa
        // Android detecta el intent de Google Maps automáticamente
        window.open(`https://maps.google.com/?q=${lat},${lng}`, '_blank');
    }
}

export const hasValidLocation = (loc) => {
    if (!loc) return false;

    const lat = loc.lat !== undefined ? loc.lat : loc.latitude;
    const lng = loc.lng !== undefined ? loc.lng : loc.longitude;

    // Check if bounds and types are correct
    if (typeof lat !== 'number' || lat < -90 || lat > 90) return false;
    if (typeof lng !== 'number' || lng < -180 || lng > 180) return false;

    // Null Island (0,0) is a common bad GPS default
    if (lat === 0 && lng === 0) return false;

    return true;
};

// ─── Location Pin Button ──────────────────────────────────────────────────────

export default function LocationPin({ lat, lng }) {
    const { t } = useLanguage();
    const [pulse, setPulse] = useState(false);

    return (
        <div style={{ display: 'inline-block' }} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            <button
                className="map-pin-btn"
                onPointerDown={(e) => {
                    e.stopPropagation();
                    setPulse(true);
                    setTimeout(() => setPulse(false), 600);
                    openGoogleMaps(lat, lng);
                }}
                title={t('view_purchase_location') || "View purchase location"}
                style={{
                    position: "relative",
                    background: "none", border: "none",
                    cursor: "pointer", padding: 4,
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    borderRadius: "50%",
                    WebkitTapHighlightColor: "transparent",
                    outline: "none",
                }}
            >
                {/* Pulse ring opacity animated */}
                <span className={`location-pin-pulse ${pulse ? 'active' : ''}`} style={{
                    position: "absolute", inset: -2,
                    borderRadius: "50%",
                    border: "2px solid var(--primary-violet)",
                    opacity: 0,
                    pointerEvents: "none"
                }} />

                <span style={{
                    fontSize: 16,
                    filter: "drop-shadow(0 1px 3px rgba(139, 92, 246, 0.4))",
                    transition: "transform 0.15s",
                    display: "block",
                    transform: pulse ? "scale(1.2)" : "scale(1)",
                }}>
                    📍
                </span>
            </button>

            <style>{`
                .location-pin-pulse.active {
                    animation: pinPulse 0.6s ease-out forwards;
                }
                @keyframes pinPulse {
                    from { transform: scale(0.8); opacity: 1; }
                    to   { transform: scale(3.5); opacity: 0; }
                }
            `}</style>
        </div>
    );
}
