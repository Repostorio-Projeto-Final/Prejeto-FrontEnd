import Modal from './Modal';
import StatusSelo from './StatusSelo';
import { dataHoraCompleta, duracao, moeda } from './formatar';

export default function ModalDetalhes({ servico, onFechar }) {
  const liberado = ['ACEITO', 'EM_ANDAMENTO', 'CONCLUIDO'].includes(servico.status);

  return (
    <Modal titulo={servico.titulo} onFechar={onFechar}>
      <div>
        <StatusSelo status={servico.status} />
        <span className="selo selo--cinza">{servico.categoria}</span>
      </div>
      <p className="muted">
        {servico.empresa}, {servico.bairro}
      </p>

      <dl className="dados dados--modal">
        <dt>Início</dt>
        <dd>{dataHoraCompleta(servico.inicioEm)}</dd>
        <dt>Duração estimada</dt>
        <dd>{duracao(servico.duracaoEstimadaMin)}</dd>
        <dt>Valor</dt>
        <dd className="valor">{moeda(servico.valor, 2)}</dd>
      </dl>

      {servico.descricao && (
        <>
          <h4>Descrição</h4>
          <p>{servico.descricao}</p>
        </>
      )}

      {liberado &&
        (servico.endereco ? (
          <p className="alerta alerta--ok">
            Endereço: {servico.endereco}
            {servico.contato ? ` · Contato: ${servico.contato}` : ''}
          </p>
        ) : (
          <p className="alerta alerta--aviso">
            Endereço exato e contato da empresa ainda não foram enviados pelo back-end para este serviço.
          </p>
        ))}

      <div className="modal__acoes">
        <button type="button" className="btn btn--secundario" onClick={onFechar}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}
