import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout';
import CampoSenha from '../../components/ui/CampoSenha';
import { api } from '../../services/apiClient';
import { useAuth, rotaInicial } from '../../context/AuthContext';
import { salvarBusca } from '../../utils/storageBusca';
import { formatarCnpj, somenteNumeros } from '../../utils/formatar';

const VAZIO = {
  nome: '',
  razaoSocial: '',
  documento: '',
  email: '',
  telefone: '',
  senha: '',
  bairroId: '',
  raioMaxKm: '10',
  lgpd: false,
};

export default function Cadastro() {
  const { entrar } = useAuth();
  const navigate = useNavigate();
  const [tipo, setTipo] = useState('TRABALHADOR');
  const [form, setForm] = useState(VAZIO);
  const [bairros, setBairros] = useState([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api.bairros().then(setBairros).catch((e) => setErro(e.message));
  }, []);

  const trabalhador = tipo === 'TRABALHADOR';
  const campo = (nome) => ({
    value: form[nome],
    onChange: (e) => setForm({ ...form, [nome]: e.target.value }),
  });

  async function aoEnviar(e) {
    e.preventDefault();
    setErro('');

    const documento = somenteNumeros(form.documento);
    if (trabalhador && documento.length !== 11) return setErro('O CPF deve ter 11 números.');
    if (!trabalhador && documento.length !== 14) return setErro('O CNPJ deve ter 14 números.');
    if (form.senha.length < 6) return setErro('A senha deve ter no mínimo 6 caracteres.');
    if (trabalhador && !form.lgpd) return setErro('É preciso aceitar o tratamento dos dados pessoais (LGPD).');

    setEnviando(true);
    try {
      let dados;
      const bairroSelecionado = bairros.find((b) => b.id === Number(form.bairroId));
      if (trabalhador) {
        dados = await api.cadastrarTrabalhador({
          nome: form.nome.trim(),
          cpf: documento,
          email: form.email.trim(),
          telefone: form.telefone.trim(),
          senha: form.senha,
          bairroId: Number(form.bairroId),
          raioMaxKm: Number(form.raioMaxKm),
          consentimentoLgpd: form.lgpd,
        });
        salvarBusca({ bairroId: Number(form.bairroId), raio: Number(form.raioMaxKm) });
      } else {
        dados = await api.cadastrarEmpresa({
          razaoSocial: form.razaoSocial.trim(),
          cnpj: documento,
          email: form.email.trim(),
          telefone: form.telefone.trim(),
          senha: form.senha,
          bairroId: Number(form.bairroId),
        });
      }
      entrar({
        ...dados,
        email: form.email.trim().toLowerCase(),
        telefone: form.telefone.trim(),
        bairroId: Number(form.bairroId),
        bairro: bairroSelecionado?.nome || '',
        ...(trabalhador
          ? { cpfMascarado: `***.***.***-${documento.slice(-2)}`, raioMaxKm: Number(form.raioMaxKm) }
          : { cnpjFormatado: formatarCnpj(documento) }),
      });
      navigate(rotaInicial(dados.perfil), { replace: true });
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthLayout>
      <form className="cartao cartao--form cartao--larga" onSubmit={aoEnviar}>
        <div className="auth__cabeca">
          <h2>Criar conta</h2>
          <p className="auth__subtitulo">Escolha seu perfil para começar no Zé do Trampo</p>
        </div>

        <div className="abas" role="tablist" aria-label="Tipo de conta">
          <button
            type="button"
            role="tab"
            aria-selected={trabalhador}
            className={trabalhador ? 'aba aba--ativa' : 'aba'}
            onClick={() => setTipo('TRABALHADOR')}
          >
            Sou trabalhador
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!trabalhador}
            className={!trabalhador ? 'aba aba--ativa' : 'aba'}
            onClick={() => setTipo('EMPRESA')}
          >
            Sou empresa
          </button>
        </div>

        {erro && (
          <p className="alerta alerta--erro" role="alert">
            {erro}
          </p>
        )}

        <div className="grade-form">
          {trabalhador ? (
            <>
              <label className="campo">
                Nome completo
                <input placeholder="Ex.: Maria Silva" {...campo('nome')} required />
              </label>
              <label className="campo">
                CPF (11 números)
                <input
                  placeholder="Somente números"
                  {...campo('documento')}
                  inputMode="numeric"
                  maxLength={14}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label className="campo">
                Razão social
                <input placeholder="Ex.: Mercado Central Ltda" {...campo('razaoSocial')} required />
              </label>
              <label className="campo">
                CNPJ (14 números)
                <input
                  placeholder="Somente números"
                  {...campo('documento')}
                  inputMode="numeric"
                  maxLength={18}
                  required
                />
              </label>
            </>
          )}
          <label className="campo">
            E-mail
            <input type="email" placeholder="voce@exemplo.com" {...campo('email')} required />
          </label>
          <label className="campo">
            Telefone
            <input type="tel" placeholder="(21) 99999-9999" {...campo('telefone')} />
          </label>
          <CampoSenha
            label="Senha (mín. 6)"
            placeholder="Mínimo 6 caracteres"
            {...campo('senha')}
            minLength={6}
            required
            autoComplete="new-password"
          />
          <label className="campo">
            Bairro
            <select {...campo('bairroId')} required>
              <option value="">Selecione</option>
              {bairros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>
          {trabalhador && (
            <label className="campo">
              Raio máximo de deslocamento (km)
              <input type="number" min="1" step="1" {...campo('raioMaxKm')} required />
            </label>
          )}
        </div>

        {trabalhador && (
          <div className="auth__consentimento">
            <label className="check">
              <input
                type="checkbox"
                checked={form.lgpd}
                onChange={(e) => setForm({ ...form, lgpd: e.target.checked })}
              />
              Aceito o tratamento dos meus dados pessoais (LGPD)
            </label>
          </div>
        )}

        <button className="btn btn--primario btn--cheio" disabled={enviando}>
          {enviando ? 'Criando conta...' : 'Criar conta'}
        </button>

        <p className="rodape-form">
          Já tem conta? <Link to="/login">Entrar</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
