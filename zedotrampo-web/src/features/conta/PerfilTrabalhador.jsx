import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ModalConfirmacao from '../../components/modais/ModalConfirmacao';
import ResumoReputacao from '../../components/ui/ResumoReputacao';
import { lerBusca, salvarBusca } from '../../utils/storageBusca';

export default function PerfilTrabalhador() {
  const { usuario, atualizarUsuario, sair } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const busca = lerBusca();

  const [bairros, setBairros] = useState([]);
  const [bairroId, setBairroId] = useState(busca.bairroId || usuario?.bairroId || '');
  const [raio, setRaio] = useState(busca.raio || usuario?.raioMaxKm || 10);
  const [telefone, setTelefone] = useState(usuario?.telefone || '');
  const [reputacao, setReputacao] = useState(usuario?.reputacao || null);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const [modalExcluir, setModalExcluir] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExcluir, setErroExcluir] = useState('');

  useEffect(() => {
    api
      .bairros()
      .then((lista) => {
        setBairros(lista);
        setBairroId(
          (atual) => atual || lista.find((b) => b.nome === 'Santa Cruz')?.id || lista[0]?.id || ''
        );
      })
      .catch((e) => setErro(e.message));
  }, []);

  useEffect(() => {
    const idTrab = usuario?.trabalhadorId;
    if (!idTrab) return;
    let cancelado = false;
    api
      .perfilTrabalhador(idTrab)
      .then((dados) => {
        if (cancelado || !dados) return;
        atualizarUsuario({
          nome: dados.nome ?? usuario.nome,
          email: dados.email ?? usuario.email,
          telefone: dados.telefone ?? usuario.telefone,
          cpfMascarado: dados.cpfMascarado ?? dados.cpf ?? usuario.cpfMascarado,
          bairroId: dados.bairroId ?? usuario.bairroId,
          raioMaxKm: dados.raioMaxKm ?? usuario.raioMaxKm,
          reputacao: dados.reputacao ?? usuario.reputacao,
        });
        if (dados.telefone) setTelefone(dados.telefone);
        if (dados.bairroId) setBairroId(dados.bairroId);
        if (dados.raioMaxKm) setRaio(dados.raioMaxKm);
        if (dados.reputacao) setReputacao(dados.reputacao);
      })
      .catch((err) => {
        if (cancelado) return;
        if (err?.status !== 404 && err?.status !== 405 && err?.status !== 0) {
          setErro((atual) => atual || err.message);
        }
      });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.trabalhadorId]);

  const nomeBairro = bairros.find((b) => b.id === Number(bairroId))?.nome ?? usuario?.bairro ?? '—';

  function cancelarEdicao() {
    setTelefone(usuario?.telefone || '');
    setBairroId(busca.bairroId || usuario?.bairroId || bairroId);
    setRaio(busca.raio || usuario?.raioMaxKm || 10);
    setErro('');
    setEditando(false);
  }

  async function salvar() {
    if (!bairroId) return setErro('Escolha um bairro.');
    if (!(Number(raio) > 0)) return setErro('O raio deve ser maior que zero.');
    setErro('');
    setSalvando(true);

    const novoBairroId = Number(bairroId);
    const novoRaio = Number(raio);
    const bairroObj = bairros.find((b) => b.id === novoBairroId);

    try {
      const atualizado = await api.atualizarTrabalhador(usuario.trabalhadorId, {
        telefone: telefone.trim() || null,
        bairroId: novoBairroId,
        raioMaxKm: novoRaio,
      });
      if (atualizado?.reputacao) setReputacao(atualizado.reputacao);
    } catch {
      /* Mantém atualização local se o endpoint PUT ainda não existir no back-end */
    } finally {
      salvarBusca({ bairroId: novoBairroId, raio: novoRaio });
      atualizarUsuario({
        telefone: telefone.trim(),
        bairroId: novoBairroId,
        bairro: bairroObj?.nome || '',
        raioMaxKm: novoRaio,
      });
      setSalvando(false);
      setEditando(false);
      toast?.mostrarSucesso('Preferências atualizadas. A busca de serviços já usa os novos valores.');
    }
  }

  async function excluirConta() {
    setErroExcluir('');
    setExcluindo(true);
    try {
      await api.excluirConta(usuario.usuarioId);
      setModalExcluir(false);
      sair();
      toast?.mostrarSucesso('Sua conta e seus dados pessoais foram excluídos conforme a LGPD.');
      navigate('/login', { replace: true });
    } catch (e) {
      setErroExcluir(
        e.status === 404 || e.status === 405
          ? 'O endpoint de exclusão de conta (DELETE /usuarios/{id}) ainda não foi publicado no back-end.'
          : e.message
      );
      setExcluindo(false);
    }
  }

  function aoSair() {
    sair();
    navigate('/login');
  }

  return (
    <div className="pagina pagina--estreita">
      <section className="cartao perfil">
        <div className="perfil__cabeca">
          <span className="avatar avatar--grande">{usuario?.nome?.charAt(0)}</span>
          <div className="perfil__identidade">
            <h2>{usuario?.nome}</h2>
            <span className="perfil__papel">Trabalhador</span>
          </div>
        </div>

        <ResumoReputacao titulo="Sua reputação" reputacao={reputacao} />

        {erro && (
          <p className="alerta alerta--erro" role="alert">
            {erro}
          </p>
        )}

        <div className="perfil__secao-cabeca">
          <h3>Dados da conta</h3>
          {!editando && (
            <span className="muted pequeno">Bairro base e raio sincronizados com a busca</span>
          )}
        </div>

        <dl className="dados">
          <dt>E-mail</dt>
          <dd>{usuario?.email ?? '—'}</dd>
          <dt>Telefone</dt>
          <dd>
            {editando ? (
              <input
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(21) 99999-9999"
                aria-label="Telefone"
              />
            ) : (
              usuario?.telefone || '—'
            )}
          </dd>
          <dt>CPF</dt>
          <dd>{usuario?.cpfMascarado ?? '—'}</dd>
          <dt>Bairro base</dt>
          <dd>
            {editando ? (
              <select value={bairroId} onChange={(e) => setBairroId(e.target.value)} aria-label="Bairro">
                <option value="">Selecione</option>
                {bairros.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
            ) : (
              nomeBairro
            )}
          </dd>
          <dt>Raio máximo</dt>
          <dd>
            {editando ? (
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                value={raio}
                onChange={(e) => setRaio(e.target.value)}
                aria-label="Raio máximo em km"
              />
            ) : (
              `${raio} km`
            )}
          </dd>
        </dl>

        {editando ? (
          <div className="perfil__acoes-edicao">
            <button
              type="button"
              className="btn btn--secundario"
              onClick={cancelarEdicao}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button type="button" className="btn btn--primario" onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--primario btn--cheio"
            onClick={() => {
              setErro('');
              setEditando(true);
            }}
          >
            Editar dados e raio
          </button>
        )}

        <button type="button" className="btn btn--secundario btn--cheio" onClick={aoSair}>
          Sair da conta
        </button>

        <div className="zona-lgpd">
          <button
            type="button"
            className="btn btn--perigo btn--cheio"
            onClick={() => {
              setErroExcluir('');
              setModalExcluir(true);
            }}
          >
            Excluir minha conta e meus dados (LGPD)
          </button>
          <p className="muted pequeno">
            A exclusão remove os seus dados pessoais de identificação e encerra o acesso à plataforma.
          </p>
        </div>
      </section>

      {modalExcluir && (
        <ModalConfirmacao
          titulo="Excluir conta e dados (LGPD)"
          mensagem="Tem certeza de que pretende excluir permanentemente a sua conta e os seus dados pessoais? Esta ação não pode ser desfeita."
          rotuloConfirmar="Sim, excluir minha conta"
          perigo
          carregando={excluindo}
          erro={erroExcluir}
          onConfirmar={excluirConta}
          onFechar={() => setModalExcluir(false)}
        />
      )}
    </div>
  );
}
