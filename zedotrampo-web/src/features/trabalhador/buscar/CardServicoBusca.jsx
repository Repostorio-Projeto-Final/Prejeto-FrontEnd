import { dataHora, duracao, km, moeda } from '../../../utils/formatar';

function classeCategoria(categoria) {
  const texto = String(categoria || '').toLowerCase();
  if (!texto) return '';
  if (['limpeza', 'faxina', 'diaria', 'diária', 'domest'].some((k) => texto.includes(k))) {
    return 'servico__inicial--limpeza';
  }
  if (['obra', 'reforma', 'pedreiro', 'pintura', 'constru', 'eletr', 'elétr', 'encan'].some((k) => texto.includes(k))) {
    return 'servico__inicial--obra';
  }
  if (['entrega', 'frete', 'logíst', 'logist', 'mudança', 'mudanca', 'moto', 'transporte'].some((k) => texto.includes(k))) {
    return 'servico__inicial--entrega';
  }
  if (['cozinha', 'alimento', 'evento', 'garçom', 'garcom', 'buffet'].some((k) => texto.includes(k))) {
    return 'servico__inicial--evento';
  }
  return '';
}

export default function CardServicoBusca({ servico, selecionado, registrarRef, onSelecionar, onAbrir }) {
  const inicial = String(servico.titulo || 'S').trim().charAt(0).toUpperCase();
  const minDuracao = servico.duracaoEstimadaMin ?? servico.duracaoMin;

  return (
    <article
      ref={registrarRef}
      tabIndex={0}
      aria-selected={selecionado}
      className={'servico' + (selecionado ? ' servico--ativo' : '')}
      onMouseEnter={() => onSelecionar(servico.id)}
      onClick={() => onSelecionar(servico.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelecionar(servico.id);
        }
      }}
    >
      <span className={`servico__inicial ${classeCategoria(servico.categoria)}`} aria-hidden="true">
        {inicial}
      </span>

      <div className="servico__info">
        <div className="servico__badges">
          {servico.categoria && <span className="servico__cat">{servico.categoria}</span>}
          {servico.distanciaKm != null && (
            <span className="servico__distancia">{km(servico.distanciaKm)}</span>
          )}
        </div>

        <h3>{servico.titulo}</h3>

        <p className="muted servico__meta">
          {[servico.empresa, servico.bairro].filter(Boolean).join(' · ')}
        </p>

        {(servico.inicioEm || minDuracao != null) && (
          <p className="muted pequeno servico__agenda">
            {servico.inicioEm && <span>Início: {dataHora(servico.inicioEm)}</span>}
            {servico.inicioEm && minDuracao != null && <span> · </span>}
            {minDuracao != null && <span>{duracao(minDuracao)}</span>}
          </p>
        )}
      </div>

      <div className="servico__acao">
        <div className="servico__preco-bloco">
          <strong className="valor">{moeda(servico.valor)}</strong>
          {selecionado && <span className="servico__mapa-tag">No mapa</span>}
        </div>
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
