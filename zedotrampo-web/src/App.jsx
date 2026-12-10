import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { RotaProtegida, RotaPublica } from './components/Rotas';
import Layout from './components/Layout';
import Login from './pages/Login';
import Cadastro from './pages/Cadastro';
import BuscarServicos from './pages/BuscarServicos';
import DetalheServico from './pages/DetalheServico';
import MeusServicos from './pages/MeusServicos';
import EmpresaServicos from './pages/EmpresaServicos';
import PublicarServico from './pages/PublicarServico';
import EmpresaDetalheServico from './pages/EmpresaDetalheServico';
import PainelPrefeitura from './pages/PainelPrefeitura';
import Perfil from './pages/Perfil';
import Configuracoes from './pages/Configuracoes';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<RotaPublica />}>
              <Route path="/login" element={<Login />} />
              <Route path="/cadastro" element={<Cadastro />} />
            </Route>

            <Route element={<RotaProtegida />}>
              <Route element={<Layout />}>
                {/* Trabalhador */}
                <Route element={<RotaProtegida perfil="TRABALHADOR" />}>
                  <Route path="/buscar" element={<BuscarServicos />} />
                  <Route path="/servicos/:id" element={<DetalheServico />} />
                  <Route path="/meus-servicos" element={<MeusServicos />} />
                </Route>

                {/* Empresa */}
                <Route element={<RotaProtegida perfil="EMPRESA" />}>
                  <Route path="/empresa/servicos" element={<EmpresaServicos />} />
                  <Route path="/empresa/servicos/:id" element={<EmpresaDetalheServico />} />
                  <Route path="/empresa/publicar" element={<PublicarServico />} />
                </Route>

                {/* Prefeitura */}
                <Route element={<RotaProtegida perfil="ADMIN" />}>
                  <Route path="/painel" element={<PainelPrefeitura />} />
                </Route>

                <Route path="/perfil" element={<Perfil />} />
                <Route path="/configuracoes" element={<Configuracoes />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
