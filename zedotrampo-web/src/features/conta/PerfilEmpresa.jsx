import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ModalConfirmacao from '../../components/modais/ModalConfirmacao';
import ResumoReputacao from '../../components/ui/ResumoReputacao';
import { formatarCnpj } from '../../utils/formatar';

export default function PerfilEmpresa() {
  const { usuario, atualizarUsuario, sair } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [bairros, setBairros] = useState([]);
  const [razaoSocial, setRazaoSocial] = useState(usuario?.nome || '');
  const [telefone, setTelefone] = useState(usuario?.telefone || '');
  const [bairroId, setBairroId] = useState(usuario?.bairroId || '');
  const [reputacao, setReputacao] = useState(usuario?.reputacao || null);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const [modalExcluir, setModalExcluir] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExcluir, setErroExcluir] = useState('');

  useEffect(() => {
    api.bairros().then(setBairros).catch((e) => setErro(e.message));
  }, []);

  useEffect(() => {
    if (!usuario?.empresaId) return;
    api
      .perfilEmpresa(usuario.empresaId)
      .then((dados) => {
        if (!dados) return;
        atualizarUsuario({
          nome: dados.razaoSocial ?? dados.nome ?? usuario.nome,
          email: dados.email ?? usuario.email,
          telefone: dados.telefone ?? usuario.telefone,
          cnpjFormatado:
            formatarCnpj(dados.cnpj) !== '—' ? formatarCnpj(dados.cnpj) : usuario.cnpjFormatado,
          bairroId: dados.bairroId ?? usuario.bairroId,
          reputacao: dados.reputacao ?? usuario.reputacao,
        });
        if (dados.razaoSocial || dados.nome) setRazaoSocial(dados.razaoSocial ?? dados.nome);
        if (dados.telefone) setTelefone(dados.telefone);
        if (dados.bairroId) setBairroId(dados.bairroId);
        if (dados.reputacao) setReputacao(dados.reputacao);
      })
      .catch(() => {
        /* Endpoint de perfil opcional no back-end */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.empresaId]);

  const nomeBairro = bairros.find((b) => b.id === Number(bairroId))?.nome ?? usuario?.bairro ?? '—';

  function cancelarEdicao() {
    setRazaoSocial(usuario?.nome || '');
    setTelefone(usuario?.telefone || '');
    setBairroId(usuario?.bairroId || bairroId);
    setErro('');
    setEditando(false);
  }

  async function salvar() {
    if (!razaoSocial.trim()) return setErro('Informe a razão social.');
    if (!bairroId) return setErro('Escolha um bairro.');
    setErro('');
    setSalvando(true);

    const novoBairroId = Number(bairroId);
    const bairroObj = bairros.find((b) => b.id === novoBairroId);

    try {
      const atualizado = await api.atualizarEmpresa(usuario.empresaId, {
        razaoSocial: razaoSocial.trim(),
        telefone: telefone.trim() || null,
        bairroId: novoBairroId,
      });
      if (atualizado?.reputacao) setReputacao(atualizado.reputacao);
      atualizarUsuario({
        nome: razaoSocial.trim(),
        telefone: telefone.trim(),
        bairroId: novoBairroId,
        bairro: bairroObj?.nome || '',
      });
      setEditando(false);
      toast?.mostrarSucesso('Dados da empresa atualizados.');
    } catch (e) {
      setErro(e?.message || 'Não foi possível atualizar os dados da empresa agora.');
    } finally {
      setSalvando(false);
    }
  }

  async function excluirConta() {
    setErroExcluir('');
    setExcluindo(true);
    try {
      await api.excluirConta(usuario.usuarioId);
      setModalExcluir(false);
      sair();
      toast?.mostrarSucesso('Conta da empresa e dados excluídos conforme a LGPD.');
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
            <span className="perfil__papel">Empresa</span>
          </div>
        </div>

        <ResumoReputacao titulo="Reputação da empresa" reputacao={reputacao} />

        {erro && (
          <p className="alerta alerta--erro" role="alert">
            {erro}
          </p>
        )}

        <div className="perfil__secao-cabeca">
          <h3>Dados da empresa</h3>
          {!editando && <span className="muted pequeno">Cadastro e região principal</span>}
        </div>

        <dl className="dados">
          <dt>Razão social</dt>
          <dd>
            {editando ? (
              <input
                type="text"
                value={razaoSocial}
                onChange={(e) => setRazaoSocial(e.target.value)}
                aria-label="Razão social"
              />
            ) : (
              usuario?.nome || '—'
            )}
          </dd>
          <dt>CNPJ</dt>
          <dd>{usuario?.cnpjFormatado ?? '—'}</dd>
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
          <dt>Bairro</dt>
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
            Editar dados da empresa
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
            Excluir conta e dados da empresa (LGPD)
          </button>
          <p className="muted pequeno">
            A exclusão remove os dados cadastrais da empresa e encerra o acesso à plataforma.
          </p>
        </div>
      </section>

      {modalExcluir && (
        <ModalConfirmacao
          titulo="Excluir conta da empresa (LGPD)"
          mensagem="Tem certeza de que pretende excluir permanentemente a conta da empresa e seus dados? Esta ação não pode ser desfeita."
          rotuloConfirmar="Sim, excluir conta"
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
