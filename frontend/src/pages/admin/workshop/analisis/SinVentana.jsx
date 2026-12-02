import { Skeleton, SkeletonBlock } from '../../../../components/standard';

/**
 * Lo que ven Anuncios de Meta y Tráfico cuando todavía no hay días que pedir: mientras llegan los
 * talleres (de ellos sale la ventana), un esqueleto; si la selección quedó vacía, el aviso.
 */
const SinVentana = ({ cargando }) => (
    <div className="dc-shell dc-shell--embebido">
        {cargando ? (
            <Skeleton label="Cargando los talleres…">
                <SkeletonBlock height={120} radius={16} />
                <SkeletonBlock height={320} radius={16} step={1} />
            </Skeleton>
        ) : (
            <section className="panel wr-vacio" role="status">
                <p className="t-h3">Ningún taller en esta selección</p>
                <p className="t-sm mut">Elegí al menos uno o ampliá el período: de los talleres salen los días que se miran.</p>
            </section>
        )}
    </div>
);

export default SinVentana;
