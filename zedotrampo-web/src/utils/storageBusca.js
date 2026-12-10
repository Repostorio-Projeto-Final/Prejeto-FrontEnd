const CHAVE = 'zdt_busca';

export function lerBusca() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) || {};
  } catch {
    return {};
  }
}

export function salvarBusca(parcial) {
  localStorage.setItem(CHAVE, JSON.stringify({ ...lerBusca(), ...parcial }));
}
