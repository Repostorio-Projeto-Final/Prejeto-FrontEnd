import { dataHora, km, moeda } from '../../../utils/formatar';

export default function CardServicoBusca({ servico, selecionado, registrarRef, onSelecionar, onAbrir }) {
  return (
    <article
      ref={registrarRef}
      className={'servico' + (selecionado ? ' servico--ativo' : '')}
      onMouseEnter={() => onSelecionar(servico.id)}
      onClick={() => onSelecionar(servico.id)}
    >
      <span className="servico__inicial">{servico.titulo.charAt(0)}</span>
      <div className="servico__info">
        <h3>{servico.titulo}</h3>
        {servico.empresa && <p className="muted">{servico.empresa}</p>}
        <p className="muted">
          {servico.bairro}
          {servico.categoria ? ` · ${servico.categoria}` : ''}
          {servico.distanciaKm != null && (
            <>
              , <strong className="distancia">{km(servico.distanciaKm)}</strong>
            </>
          )}
        </p>
        {servico.inicioEm && <p className="muted">{dataHora(servico.inicioEm)}</p>}
      </div>
      <div className="servico__acao">
        <strong className="valor">{moeda(servico.valor)}</strong>
        <button
          type="button"
          className="btn btn--primario btn--pequeno"
          onClick={(e) => {
            e.stopPropagation();
            onAbrir(servico);
          }}
        >
          Ver detalhes
        </button>
      </div>
    </article>
  );
}
