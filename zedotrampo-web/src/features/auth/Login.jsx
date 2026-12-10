import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout';
import CampoSenha from '../../components/ui/CampoSenha';
import { api } from '../../services/apiClient';
import { useAuth, rotaInicial } from '../../context/AuthContext';
import { salvarBusca } from '../../utils/storageBusca';

export default function Login() {
  const { entrar } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const dados = await api.login(email, senha);
      if (dados.bairroId || dados.raioMaxKm) {
        salvarBusca({
          ...(dados.bairroId ? { bairroId: dados.bairroId } : {}),
          ...(dados.raioMaxKm ? { raio: dados.raioMaxKm } : {}),
        });
      }
      const trabalhadorId =
        dados.trabalhadorId ?? (dados.perfil === 'TRABALHADOR' ? dados.perfilId : undefined);
      const empresaId =
        dados.empresaId ?? (dados.perfil === 'EMPRESA' ? dados.perfilId : undefined);

      entrar({
        ...dados,
        trabalhadorId,
        empresaId,
        email: email.trim().toLowerCase(),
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
      <form className="cartao cartao--form" onSubmit={aoEnviar}>
        <div className="auth__cabeca">
          <h2>Entrar</h2>
          <p className="auth__subtitulo">Acesse sua conta para continuar</p>
        </div>

        {erro && (
          <p className="alerta alerta--erro" role="alert">
            {erro}
          </p>
        )}

        <label className="campo">
          E-mail
          <input
            type="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </label>

        <CampoSenha
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="Digite sua senha"
          autoComplete="current-password"
        />

        <button className="btn btn--primario btn--cheio" disabled={enviando}>
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>

        <p className="rodape-form">
          Não tem conta? <Link to="/cadastro">Cadastre-se</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
