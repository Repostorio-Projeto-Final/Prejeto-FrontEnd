import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, rotaInicial } from '../context/AuthContext';

export function RotaProtegida({ perfil }) {
  const { usuario } = useAuth();
  if (!usuario) return <Navigate to="/login" replace />;
  if (perfil && usuario.perfil !== perfil) return <Navigate to={rotaInicial(usuario.perfil)} replace />;
  return <Outlet />;
}

export function RotaPublica() {
  const { usuario } = useAuth();
  if (usuario) return <Navigate to={rotaInicial(usuario.perfil)} replace />;
  return <Outlet />;
}
