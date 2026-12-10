import { useState } from 'react';
import Modal from './Modal';
import { api } from '../../services/apiClient';
import { dataHora } from '../../utils/formatar';

const PRAZO_MINUTOS = 90;

export default function ModalCancelar({ servico, usuarioId, onFechar, onCancelado }) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const minutosRestantes = Math.floor((new Date(servico.inicioEm) - new Date()) / 60000);
  const foraDoPrazo = servico.status === 'ACEITO' && minutosRestantes < PRAZO_MINUTOS;

  async function confirmar() {
    setErro('');
    setEnviando(true);
    try {
      await api.cancelarServico(servico.id, usuarioId, motivo.trim());
      onCancelado();
    } catch (e) {
      setErro(e.message);
      setEnviando(false);
    }
  }

  return (
    <Modal titulo="Cancelar serviço" onFechar={onFechar}>
      <div className="modal__destaque">
        <strong>{servico.titulo}</strong>
        <span className="muted pequeno">Agendado para {dataHora(servico.inicioEm)}</span>
      </div>

      {foraDoPrazo && (
        <p className="alerta alerta--aviso" role="alert">
          {minutosRestantes <= 0
            ? 'O horário previsto de início já passou. O cancelamento fica registrado no seu histórico.'
            : `Faltam menos de ${PRAZO_MINUTOS} min para o início. O cancelamento ficará registrado no seu histórico.`}
        </p>
      )}

      <label className="campo">
        Motivo do cancelamento (opcional)
        <textarea
          rows={3}
          maxLength={255}
          placeholder="Informe brevemente o motivo..."
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
        <span className="contador">{motivo.length}/255</span>
      </label>

      {erro && (
        <p className="alerta alerta--erro" role="alert">
          {erro}
        </p>
      )}

      <div className="modal__acoes">
        <button type="button" className="btn btn--secundario" onClick={onFechar} disabled={enviando}>
          Voltar
        </button>
        <button type="button" className="btn btn--perigo" onClick={confirmar} disabled={enviando}>
          {enviando ? 'Cancelando...' : 'Confirmar cancelamento'}
        </button>
      </div>
    </Modal>
  );
}
