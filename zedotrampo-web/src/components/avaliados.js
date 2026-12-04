const CHAVE = 'zdt_avaliados';

function lerMapa() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) || {};
  } catch {
    return {};
  }
}

export function jaAvaliou(usuarioId, servicoId) {
  if (!usuarioId || !servicoId) return false;
  return Boolean(lerMapa()[`${usuarioId}:${servicoId}`]);
}

export function marcarAvaliado(usuarioId, servicoId) {
  if (!usuarioId || !servicoId) return;
  const atual = lerMapa();
  atual[`${usuarioId}:${servicoId}`] = true;
  localStorage.setItem(CHAVE, JSON.stringify(atual));
}
