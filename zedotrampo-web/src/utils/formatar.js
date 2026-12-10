export function moeda(valor, casas = 0) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export function dataHora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  const data = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${data} às ${hora}`;
}

export function dataHoraCompleta(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR')} · ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function duracao(min) {
  if (!min) return 'Não informada';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  if (resto === 0) return `${h} ${h === 1 ? 'hora' : 'horas'}`;
  return `${h} h ${resto} min`;
}

export function km(valor) {
  return `${Number(valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

export function percentual(valor) {
  return `${Number(valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function somenteNumeros(texto) {
  return String(texto || '').replace(/\D/g, '');
}

export function formatarCnpj(valor) {
  const digitos = somenteNumeros(valor);
  if (digitos.length !== 14) return valor || '—';
  return digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}

export function linkWhatsApp(telefone, mensagem = '') {
  const digitos = somenteNumeros(telefone);
  if (digitos.length < 10) return null;
  const comDdi = digitos.length <= 11 && !digitos.startsWith('55') ? `55${digitos}` : digitos;
  const texto = String(mensagem || '').trim();
  return texto
    ? `https://wa.me/${comDdi}?text=${encodeURIComponent(texto)}`
    : `https://wa.me/${comDdi}`;
}
