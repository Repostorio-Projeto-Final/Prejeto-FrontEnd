import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, rotaInicial } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  lerConfiguracoes,
  resetarConfiguracoes,
  salvarConfiguracoes,
} from '../../utils/configuracoes';
import { salvarBusca } from '../../utils/storageBusca';

const RAIOS_OPCOES = [3, 5, 10, 20];

export default function Configuracoes() {
  const { usuario, sair } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [cfg, setCfg] = useState(() => lerConfiguracoes());
  const [salvoAviso, setSalvoAviso] = useState('');

  useEffect(() => {
    salvarConfiguracoes(cfg);
  }, [cfg]);

  function atualizarCampo(chave, valor) {
    setSalvoAviso('');
    setCfg((prev) => {
      const proximo = { ...prev, [chave]: valor };
      if (chave === 'raioPadraoKm') {
        salvarBusca({ raio: Number(valor) });
      }
      return proximo;
    });
  }

  function aoRestaurarPadrao() {
    const padrao = resetarConfiguracoes();
    setCfg(padrao);
    salvarBusca({ raio: padrao.raioPadraoKm });
    setSalvoAviso('Configurações restauradas para o padrão do sistema.');
    toast?.mostrarSucesso('Preferências restauradas para o padrão.');
  }

  function aoSair() {
    sair();
    navigate('/login', { replace: true });
  }

  const rotaHome = rotaInicial(usuario?.perfil);

  return (
    <div className="pagina pagina--estreita">
      <div className="pagina__cabeca">
        <div>
          <h2>Configurações do sistema</h2>
          <p className="muted">
            Ajuste comportamento de mapa, busca, leitura e preferências locais do seu dispositivo
          </p>
        </div>
        <Link to={rotaHome} className="btn btn--secundario btn--pequeno">
          Voltar ao início
        </Link>
      </div>

      {salvoAviso && (
        <p className="alerta alerta--sucesso" role="status">
          {salvoAviso}
        </p>
      )}

      <section className="cartao config-bloco" aria-label="Mapa e localização">
        <div className="config-bloco__cabeca">
          <div>
            <h3>Mapa e geolocalização</h3>
            <p className="muted pequeno">
              Define como o mapa se comporta na busca e na publicação de serviços
            </p>
          </div>
          <span className="config-badge">Local</span>
        </div>

        <div className="config-lista">
          <div className="config-item">
            <div className="config-item__texto">
              <strong>Raio padrão de busca</strong>
              <p className="muted pequeno">
                Distância inicial usada ao abrir a busca de serviços próximos
              </p>
            </div>
            <div className="chips" role="group" aria-label="Raio padrão">
              {RAIOS_OPCOES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={Number(cfg.raioPadraoKm) === r ? 'chip chip--ativo' : 'chip'}
                  onClick={() => atualizarCampo('raioPadraoKm', r)}
                >
                  {r} km
                </button>
              ))}
            </div>
          </div>

          <label className="config-item config-item--toggle">
            <div className="config-item__texto">
              <strong>Ativar GPS automaticamente ao buscar</strong>
              <p className="muted pequeno">
                Tenta usar sua localização atual no navegador antes de cair no bairro selecionado
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(cfg.gpsAutomatico)}
              onChange={(e) => atualizarCampo('gpsAutomatico', e.target.checked)}
            />
          </label>

          <label className="config-item config-item--toggle">
            <div className="config-item__texto">
              <strong>Atualização automática da lista (15s)</strong>
              <p className="muted pequeno">
                Atualiza vagas próximas em segundo plano sem exigir recarregar a página
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(cfg.atualizacaoAutomatica)}
              onChange={(e) => atualizarCampo('atualizacaoAutomatica', e.target.checked)}
            />
          </label>

          <div className="config-item">
            <div className="config-item__texto">
              <strong>Camada inicial do mapa de publicação</strong>
              <p className="muted pequeno">
                Escolha entre visualização de ruas ou imagem de satélite ao marcar o local
              </p>
            </div>
            <div className="camada-seletor" role="group" aria-label="Camada inicial do mapa">
              <button
                type="button"
                className={`camada-seletor__btn ${cfg.camadaMapaPadrao === 'mapa' ? 'is-ativa' : ''}`}
                onClick={() => atualizarCampo('camadaMapaPadrao', 'mapa')}
              >
                Mapa
              </button>
              <button
                type="button"
                className={`camada-seletor__btn ${cfg.camadaMapaPadrao === 'satelite' ? 'is-ativa' : ''}`}
                onClick={() => atualizarCampo('camadaMapaPadrao', 'satelite')}
              >
                Satélite
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="cartao config-bloco" aria-label="Interface e leitura">
        <div className="config-bloco__cabeca">
          <div>
            <h3>Interface e acessibilidade</h3>
            <p className="muted pequeno">
              Adapte a densidade dos cards e o tamanho da tipografia para uso no celular ou rua
            </p>
          </div>
          <span className="config-badge">Visual</span>
        </div>

        <div className="config-lista">
          <div className="config-item">
            <div className="config-item__texto">
              <strong>Densidade das listas</strong>
              <p className="muted pequeno">
                Compacta exibe mais itens na tela; confortável dá mais respiro entre informações
              </p>
            </div>
            <div className="camada-seletor" role="group" aria-label="Densidade das listas">
              <button
                type="button"
                className={`camada-seletor__btn ${cfg.densidadeLista === 'confortavel' ? 'is-ativa' : ''}`}
                onClick={() => atualizarCampo('densidadeLista', 'confortavel')}
              >
                Confortável
              </button>
              <button
                type="button"
                className={`camada-seletor__btn ${cfg.densidadeLista === 'compacta' ? 'is-ativa' : ''}`}
                onClick={() => atualizarCampo('densidadeLista', 'compacta')}
              >
                Compacta
              </button>
            </div>
          </div>

          <label className="config-item config-item--toggle">
            <div className="config-item__texto">
              <strong>Texto ampliado</strong>
              <p className="muted pequeno">
                Aumenta levemente a escala base das fontes para facilitar a leitura rápida
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(cfg.textoAmpliado)}
              onChange={(e) => atualizarCampo('textoAmpliado', e.target.checked)}
            />
          </label>

          <label className="config-item config-item--toggle">
            <div className="config-item__texto">
              <strong>Reduzir animações</strong>
              <p className="muted pequeno">
                Minimiza transições e animações de carregamento na interface
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(cfg.movimentoReduzido)}
              onChange={(e) => atualizarCampo('movimentoReduzido', e.target.checked)}
            />
          </label>
        </div>
      </section>

      <section className="cartao config-bloco" aria-label="Conta e atalhos">
        <div className="config-bloco__cabeca">
          <div>
            <h3>Conta e ações rápidas</h3>
            <p className="muted pequeno">
              {usuario?.nome ? `Sessão ativa: ${usuario.nome}` : 'Gerencie sua sessão neste navegador'}
            </p>
          </div>
          <span className="config-badge">Conta</span>
        </div>

        <div className="config-acoes">
          <Link to="/perfil" className="btn btn--secundario">
            Abrir perfil completo
          </Link>
          <button type="button" className="btn btn--secundario" onClick={aoRestaurarPadrao}>
            Restaurar padrão
          </button>
          <button type="button" className="btn btn--perigo" onClick={aoSair}>
            Sair da conta
          </button>
        </div>
      </section>
    </div>
  );
}
