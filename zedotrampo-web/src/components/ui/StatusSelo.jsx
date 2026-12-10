const STATUS = {
  ABERTO: ['ABERTO', 'selo--aberto'],
  ACEITO: ['ACEITO', 'selo--aceito'],
  EM_ANDAMENTO: ['EM ANDAMENTO', 'selo--andamento'],
  CONCLUIDO: ['CONCLUÍDO', 'selo--concluido'],
  CANCELADO: ['CANCELADO', 'selo--cancelado'],
};

export default function StatusSelo({ status }) {
  const [rotulo, classe] = STATUS[status] ?? [status, 'selo--cinza'];
  return (
    <span className={`selo ${classe}`} data-status={status}>
      {rotulo}
    </span>
  );
}
