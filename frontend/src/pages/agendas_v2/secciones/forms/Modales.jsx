// Ventana del editor: importar preguntas de otro formulario.

import { useState } from 'react';
import { tipo } from '../../core/catalogos';
import { ord } from '../../core/datos';
import { copiarPregunta } from '../../core/formulario';
import { Icono, Modal, Sx } from '../../ui/base';
import { toast } from '../../ui/toast';
import { TituloConToken, mutarForm } from './comun';
import { Button, Chip, Grid, ModalHeader, Switch } from '../../../../components/standard';

export function fuentesImport(d, fid) { return ord(d, 'formularios').filter(x => x.id !== fid && x.preguntas.length); }

export function ModalImportar({ f, d, onCerrar, onImportado }) {
    const fs = fuentesImport(d, f.id);
    const [fuente, setFuente] = useState(fs[0] ? fs[0].id : '');
    const [sel, setSel] = useState({});
    const fo = fs.find(x => x.id === fuente) || fs[0];
    if (!fo) return null;
    const n = fo.preguntas.filter(q => sel[q.id]).length;
    const todas = () => { const t = fo.preguntas.every(q => sel[q.id]); setSel(Object.fromEntries(fo.preguntas.map(q => [q.id, !t]))); };
    const importar = () => {
        const copias = fo.preguntas.filter(q => sel[q.id]).map(copiarPregunta);
        if (!copias.length) return;
        mutarForm(f.id, 'preguntas', ps => ps.concat(copias));
        onImportado(copias[0].id);
        toast(copias.length + ' importadas');
    };
    return (
        <Modal onCerrar={onCerrar} style={{ width: 'min(760px,100%)' }} labelledBy="imp-tit">
            <ModalHeader size="lg" icon={<span className="icono-m"><Icono n="importar" s={19} /></span>} title="Importar preguntas" titleId="imp-tit"
                onClose={onCerrar} closeProps={{ 'data-nav': '' }} />
            <div className="barra" style={{ marginBottom: 12 }}>
                <Sx id="imp-f" label="Formulario" valor={fo.id} opciones={fs.map(x => ({ v: x.id, n: x.nombre + ' · ' + x.preguntas.length }))}
                    onChange={v => { setFuente(v); setSel({}); }} />
                <Button onClick={todas}>Todas</Button>
            </div>
            <Grid variant="list" style={{ maxHeight: 'min(50vh,440px)', overflow: 'auto' }}>
                {fo.preguntas.map(q => {
                    const on = !!sel[q.id];
                    return (
                        <button key={q.id} type="button" className="ct-fila" role="checkbox" aria-checked={on}
                            style={{ width: '100%', textAlign: 'left', ...(on ? { background: 'var(--brand-secondary-surface)' } : {}) }}
                            onClick={() => setSel(s => ({ ...s, [q.id]: !s[q.id] }))}>
                            <Switch checked={on} />
                            <b><TituloConToken t={q.titulo} /></b>
                            <Chip color="var(--idle)" subtle>{tipo(q.tipo).n}</Chip>
                        </button>
                    );
                })}
            </Grid>
            <div className="barra" style={{ marginTop: 16 }}>
                <span className="t-sm mut">{n ? n + ' seleccionadas' : 'Elegí preguntas'}</span>
                <div className="barra-der">
                    <Button size="md" data-nav="" onClick={onCerrar}>Cancelar</Button>
                    <Button variant="primary" size="md" icon={<Icono n="importar" />} disabled={!n} onClick={importar}>Importar{n ? ' ' + n : ''}</Button>
                </div>
            </div>
        </Modal>
    );
}
