import { afterEach, describe, expect, it } from 'vitest';
import { resumenDe } from './modelo';
import { money, ocultarMontos, verMonto, verTexto } from './montos';
import { plata } from './personalModelo';
import { pm } from './reciboPdf';

const persona = { n: 'Persona', tot: 1250, base: 1000, com: 250, mov: [], falta: 1250, neto: 1250 };

describe('el ojito de Finanzas', () => {
    afterEach(() => ocultarMontos(false));

    it('tapa lo que se ve, sin signo ni cantidad de cifras', () => {
        ocultarMontos(true);
        expect([verMonto(5), verMonto(-23189.4), plata(4735), plata(10, 'USD')]).toEqual(['$••••', '$••••', 'R$ ••••', 'US$ ••••']);
        expect(verTexto('Vale el de equipo: $1.234,50 (bancos $900).')).toBe('Vale el de equipo: $•••• (bancos $••••).');
    });

    it('no toca lo que sale de la pantalla: el mensaje, el PDF y las notas', () => {
        const antes = resumenDe(persona, 'Diciembre');
        ocultarMontos(true);
        expect(resumenDe(persona, 'Diciembre')).toBe(antes);
        expect([money(1250), pm(-3)]).toEqual(['$1.250,00', '-$3,00']);
    });
});
