const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export class ApiError extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.status = status; // 0 = sem conexão
  }
}

async function request(caminho, { method = 'GET', body } = {}) {
  let resposta;
  try {
    resposta = await fetch(BASE_URL + caminho, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Não conseguimos falar com o servidor. Verifique sua internet.', 0);
  }

  if (resposta.status === 204) return null;

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    /* resposta sem corpo */
  }

  if (!resposta.ok) {
    throw new ApiError(dados?.mensagem || 'Algo deu errado. Tente de novo.', resposta.status);
  }
  return dados;
}

export const api = {
  // Autenticação
  login: (email, senha) => request('/auth/login', { method: 'POST', body: { email, senha } }),
  cadastrarTrabalhador: (dados) => request('/auth/cadastro/trabalhador', { method: 'POST', body: dados }),
  cadastrarEmpresa: (dados) => request('/auth/cadastro/empresa', { method: 'POST', body: dados }),

  // Domínio
  bairros: () => request('/bairros'),
  categorias: () => request('/categorias'),

  // Serviços (Trabalhador e Geral)
  servicosProximos: (lat, lng, raio) =>
    request(`/servicos/proximos?lat=${lat}&lng=${lng}&raio=${raio}`),
  detalheServico: (servicoId) => request(`/servicos/${servicoId}`),
  aceitarServico: (servicoId, trabalhadorId, coordenadas = null) =>
    request(`/servicos/${servicoId}/aceitar`, {
      method: 'PATCH',
      body: {
        trabalhadorId,
        ...(coordenadas?.latitude != null && coordenadas?.longitude != null
          ? {
              latitude: Number(coordenadas.latitude),
              longitude: Number(coordenadas.longitude),
            }
          : {}),
      },
    }),
  servicosDoTrabalhador: (trabalhadorId) => request(`/servicos/trabalhador/${trabalhadorId}`),
  cancelarServico: (servicoId, usuarioId, motivo) =>
    request(`/servicos/${servicoId}/cancelar`, {
      method: 'PATCH',
      body: { usuarioId, motivo: motivo || null },
    }),

  // Serviços (Empresa)
  servicosDaEmpresa: (empresaId) => request(`/servicos/empresa/${empresaId}`),
  publicarServico: (dados) => request('/servicos', { method: 'POST', body: dados }),
  iniciarServico: (servicoId, empresaId) =>
    request(`/servicos/${servicoId}/iniciar`, { method: 'PATCH', body: { empresaId } }),
  concluirServico: (servicoId, empresaId) =>
    request(`/servicos/${servicoId}/concluir`, { method: 'PATCH', body: { empresaId } }),

  // Avaliações
  avaliar: (dados) => request('/avaliacoes', { method: 'POST', body: dados }),

  // Perfil e LGPD
  perfilTrabalhador: (trabalhadorId) => request(`/trabalhadores/${trabalhadorId}`),
  atualizarTrabalhador: (trabalhadorId, dados) =>
    request(`/trabalhadores/${trabalhadorId}`, { method: 'PUT', body: dados }),
  perfilEmpresa: (empresaId) => request(`/empresas/${empresaId}`),
  atualizarEmpresa: (empresaId, dados) =>
    request(`/empresas/${empresaId}`, { method: 'PUT', body: dados }),
  excluirConta: (usuarioId) => request(`/usuarios/${usuarioId}`, { method: 'DELETE' }),

  // Painel da Prefeitura
  painelResumo: (raio = 10) => request(`/painel/resumo?raio=${raio}`),
  painelServicosPorBairro: () => request('/painel/servicos-por-bairro'),
  painelOfertaDemanda: (dias = 30) => request(`/painel/oferta-demanda?dias=${dias}`),
};
