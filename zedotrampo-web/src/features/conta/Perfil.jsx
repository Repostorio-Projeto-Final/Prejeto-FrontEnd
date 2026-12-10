import { useAuth } from '../../context/AuthContext';
import PerfilTrabalhador from './PerfilTrabalhador';
import PerfilEmpresa from './PerfilEmpresa';

export default function Perfil() {
  const { usuario } = useAuth();
  if (usuario?.perfil === 'EMPRESA') return <PerfilEmpresa />;
  return <PerfilTrabalhador />;
}
