const CHAVE_CONFIG = 'zdt_configuracoes';

const CONFIG_PADRAO = {
  // Mapa e localização
  raioPadraoKm: 10,
  gpsAutomatico: true,
  atualizacaoAutomatica: true,
  camadaMapaPadrao: 'mapa', // 'mapa' | 'satelite'

  // Conforto visual e acessibilidade
  densidadeLista: 'confortavel', // 'confortavel' | 'compacta'
  textoAmpliado: false,
  movimentoReduzido: false,

  // Alertas e operação
  avisosSonoros: false,
  resumoAtualizacao: true,
};

export function lerConfiguracoes() {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_CONFIG));
    return { ...CONFIG_PADRAO, ...(bruto && typeof bruto === 'object' ? bruto : {}) };
  } catch {
    return { ...CONFIG_PADRAO };
  }
}

export function salvarConfiguracoes(parcial) {
  const proxima = { ...lerConfiguracoes(), ...parcial };
  try {
    localStorage.setItem(CHAVE_CONFIG, JSON.stringify(proxima));
  } catch {
    /* ignora falha de storage */
  }
  aplicarConfiguracoesNoDocumento(proxima);
  return proxima;
}

export function resetarConfiguracoes() {
  try {
    localStorage.removeItem(CHAVE_CONFIG);
  } catch {
    /* ignora falha de storage */
  }
  const padrao = { ...CONFIG_PADRAO };
  aplicarConfiguracoesNoDocumento(padrao);
  return padrao;
}

export function aplicarConfiguracoesNoDocumento(cfg = lerConfiguracoes()) {
  if (typeof document === 'undefined') return;
  const raiz = document.documentElement;
  raiz.dataset.densidade = cfg.densidadeLista === 'compacta' ? 'compacta' : 'confortavel';
  raiz.dataset.textoAmpliado = cfg.textoAmpliado ? 'true' : 'false';
  raiz.dataset.movimentoReduzido = cfg.movimentoReduzido ? 'true' : 'false';
}
