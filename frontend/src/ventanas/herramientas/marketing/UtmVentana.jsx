import UTMGenerator from '../../../components/operations/UTMGenerator';

/** Herramientas › Generar UTMs (ADR-W462, antes debajo de Marketing › Ajustes). Es Tailwind: va fuera del `.dc-shell`. */
export default function UtmVentana() {
    return <div className="p-4"><UTMGenerator /></div>;
}
