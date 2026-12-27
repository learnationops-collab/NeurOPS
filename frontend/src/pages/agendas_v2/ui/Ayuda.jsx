// El «?» que explica una cosa: al pasar el mouse, al tocarlo o con el teclado (Tooltip, components/standard).
export default function Ayuda({ de, children }) {
    return <button type="button" className="ayuda" data-nav="" data-tip={de + '|' + children} aria-label={de + ': ' + children}>?</button>;
}
