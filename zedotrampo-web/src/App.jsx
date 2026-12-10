import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { RotaProtegida, RotaPublica } from './routes/Rotas';
import Layout from './components/layout/Layout';

import Login from './features/auth/Login';
import Cadastro from './features/auth/Cadastro';

import BuscarServicos from './features/trabalhador/buscar/BuscarServicos';
import DetalheServico from './features/trabalhador/DetalheServico';
import MeusServicos from './features/trabalhador/MeusServicos';

import EmpresaServicos from './features/empresa/EmpresaServicos';
import EmpresaDetalheServico from './features/empresa/EmpresaDetalheServico';
import PublicarServico from './features/empresa/publicar/PublicarServico';

import PainelPrefeitura from './features/prefeitura/PainelPrefeitura';

import Perfil from './features/conta/Perfil';
import Configuracoes from './features/conta/Configuracoes';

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
