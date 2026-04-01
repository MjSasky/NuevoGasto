import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { Loader2, MessageCircle, AlertCircle, CheckCircle } from 'lucide-react';

export default function WhatsAppSettings({ userId }) {
    const [linkedNumber, setLinkedNumber] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [phoneInput, setPhoneInput] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        if (!userId) return;

        const q = query(collection(db, 'whatsapp_links'), where('uid', '==', userId));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            if (!snapshot.empty) {
                // User has a linked number
                const docSnap = snapshot.docs[0];
                setLinkedNumber({ id: docSnap.id, ...docSnap.data() });
            } else {
                setLinkedNumber(null);
            }
            setLoading(false);
        }, (err) => {
            console.error(err);
            setLoading(false);
            setError('Error al cargar datos de WhatsApp');
        });

        return () => unsubscribe();
    }, [userId]);

    const handleLink = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        // Basic validation and sanitization
        if (!phoneInput.trim()) {
            setError('Ingresá un número de teléfono válido.');
            return;
        }

        // Remove Spaces, dashes, plus sign, etc. Just keep digits.
        const sanitizedNum = phoneInput.replace(/\D/g, '');

        if (sanitizedNum.length < 8) {
            setError('El número parece muy corto. Recordá incluir el código de país.');
            return;
        }

        setActionLoading(true);
        try {
            const docRef = doc(db, 'whatsapp_links', sanitizedNum);
            
            await setDoc(docRef, {
                uid: userId,
                phone: phoneInput, // Keep original visual format for display if needed
                createdAt: serverTimestamp()
            });

            setSuccess('¡Tu WhatsApp está vinculado! Escribile un mensaje a [número_del_bot_empresa] para empezar.');
            setPhoneInput('');
        } catch (err) {
            console.error(err);
            setError('Hubo un error al vincular el número.');
        } finally {
            setActionLoading(false);
        }
    };

    const handleUnlink = async () => {
        if (!linkedNumber) return;
        setError('');
        setSuccess('');
        setActionLoading(true);
        try {
            await deleteDoc(doc(db, 'whatsapp_links', linkedNumber.id));
            setSuccess('Número desvinculado correctamente.');
        } catch (err) {
            console.error(err);
            setError('Error al desvincular el número.');
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
                <Loader2 className="spin" size={24} color="var(--text-secondary)" />
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px' }}>
            {error && (
                <div className="pop-in" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', padding: '12px', borderRadius: '12px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertCircle size={18} style={{ flexShrink: 0 }} />
                    <span style={{ lineHeight: 1.4 }}>{error}</span>
                </div>
            )}
            
            {success && (
                <div className="pop-in" style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#4ade80', padding: '12px', borderRadius: '12px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckCircle size={18} style={{ flexShrink: 0 }} />
                    <span style={{ lineHeight: 1.4 }}>{success}</span>
                </div>
            )}

            {linkedNumber ? (
                <div className="pop-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ background: '#25D366', borderRadius: '50%', padding: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <MessageCircle size={24} color="white" />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 600, color: 'white' }}>WhatsApp Vinculado</span>
                            <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>+{linkedNumber.id}</span>
                        </div>
                    </div>
                    
                    <button 
                        className="danger-btn-compact" 
                        onClick={handleUnlink}
                        disabled={actionLoading}
                        style={{ alignSelf: 'flex-start', background: 'transparent', border: '1px solid rgba(239, 68, 68, 0.3)', width: 'auto', padding: '8px 16px' }}
                    >
                        {actionLoading ? <Loader2 size={16} className="spin" /> : 'Desvincular'}
                    </button>
                </div>
            ) : (
                <div className="pop-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        Vinculá tu WhatsApp para pedirle a la Inteligencia Artificial de NuevoGasto que anote tus gastos por mensaje de texto o audio.
                    </div>
                    
                    <form onSubmit={handleLink} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginLeft: '4px' }}>
                                Número de celular (con código de país)
                            </label>
                            <input 
                                type="tel" 
                                value={phoneInput}
                                onChange={(e) => setPhoneInput(e.target.value)}
                                placeholder="Ej: +54 9 11 1234 5678"
                                className="confirm-input-compact"
                                style={{ width: '100%', boxSizing: 'border-box' }}
                                disabled={actionLoading}
                            />
                            <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginLeft: '4px' }}>
                                Ingresá el número internacional sin el signo +
                            </span>
                        </div>
                        
                        <button 
                            type="submit" 
                            className="btn-primary-compact" 
                            style={{ background: '#25D366', color: 'white', marginTop: '4px' }}
                            disabled={actionLoading}
                        >
                            {actionLoading ? <Loader2 size={16} className="spin" /> : 'Vincular WhatsApp'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
