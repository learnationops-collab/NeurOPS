// Instalar Work como app (ADR-W493): en Android/Chrome el navegador ofrece el aviso propio (beforeinstallprompt);
// en iPhone no hay aviso y se agrega desde Compartir. Dice la plataforma, si ya está instalada y si se puede instalar acá.
import { useCallback, useEffect, useState } from 'react';

const plataformaDe = (ua) => {
    if (/iphone|ipad|ipod/.test(ua) || (/macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/android/.test(ua)) return 'android';
    return 'pc';
};

const yaInstalada = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

export default function useInstalarApp() {
    const [aviso, setAviso] = useState(null);
    const [instalada, setInstalada] = useState(yaInstalada);
    const plataforma = plataformaDe(window.navigator.userAgent.toLowerCase());

    useEffect(() => {
        const alOfrecer = (e) => { e.preventDefault(); setAviso(e); };
        const alInstalar = () => { setInstalada(true); setAviso(null); };
        window.addEventListener('beforeinstallprompt', alOfrecer);
        window.addEventListener('appinstalled', alInstalar);
        return () => {
            window.removeEventListener('beforeinstallprompt', alOfrecer);
            window.removeEventListener('appinstalled', alInstalar);
        };
    }, []);

    const instalar = useCallback(async () => {
        if (!aviso) return;
        aviso.prompt();
        const { outcome } = await aviso.userChoice;
        if (outcome === 'accepted') setInstalada(true);
        setAviso(null);
    }, [aviso]);

    return { plataforma, instalada, puedeInstalar: Boolean(aviso), instalar };
}
