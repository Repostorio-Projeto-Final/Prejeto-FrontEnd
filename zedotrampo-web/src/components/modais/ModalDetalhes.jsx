import Modal from './Modal';
import StatusSelo from '../ui/StatusSelo';
import { dataHora, dataHoraCompleta, duracao, linkWhatsApp, moeda } from '../../utils/formatar';

export default function ModalDetalhes({ servico, onFechar }) {
  const liberado = ['ACEITO', 'EM_ANDAMENTO', 'CONCLUIDO'].includes(servico.status);
  const podeFalarWhatsApp = ['ACEITO', 'EM_ANDAMENTO'].includes(servico.status);
  const telefoneEmpresa = servico.empresaTelefone ?? servico.contato;
  const urlWhatsApp = podeFalarWhatsApp
    ? linkWhatsApp(
        telefoneEmpresa,
        `Olá! Aceitei o serviço "${servico.titulo}" (${dataHora(servico.inicioEm)}) pelo Zé do Trampo e gostaria de combinar os detalhes.`
      )
    : null;

  return (
    <Modal titulo={servico.titulo} onFechar={onFechar}>
      <div className="modal__selos">
        <StatusSelo status={servico.status} />
        {servico.categoria && <span className="selo selo--cinza">{servico.categoria}</span>}
      </div>

      <p className="modal__subtitulo">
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
        <div className="modal__descricao">
          <h4>Descrição do serviço</h4>
          <p>{servico.descricao}</p>
        </div>
      )}

      {liberado &&
        (servico.endereco ? (
          <p className="alerta alerta--ok">
            Endereço: {servico.endereco}
            {telefoneEmpresa ? ` · Contato: ${telefoneEmpresa}` : ''}
          </p>
        ) : (
          <p className="alerta alerta--aviso">
            Endereço exato e contato da empresa ainda não foram enviados pelo back-end para este serviço.
          </p>
        ))}

      <div className="modal__acoes">
        {urlWhatsApp && (
          <a
            href={urlWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--whatsapp"
          >
            Falar no WhatsApp
          </a>
        )}
        <button type="button" className="btn btn--secundario" onClick={onFechar}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}
