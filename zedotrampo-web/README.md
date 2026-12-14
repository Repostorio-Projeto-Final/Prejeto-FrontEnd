# Zé do Trampo — Front-end Web

Aplicação web em **React 19 + Vite 6 + Leaflet** para conexão rápida entre empresas locais e trabalhadores por proximidade geográfica, com painel analítico para gestão municipal.

## Scripts disponíveis

```bash
npm install     # Instala as dependências
npm run dev     # Inicia o servidor de desenvolvimento (http://localhost:5173)
npm run build   # Gera o bundle de produção em dist/
npm run lint    # Verifica lint com ESLint
npm run preview # Visualiza o build de produção localmente
```

Configure a URL do back-end copiando `.env.example` para `.env`:

```env
VITE_API_URL=http://localhost:8080
```

## Arquitetura do projeto (`src/`)

```text
src/
├── main.jsx                 # Entrypoint da aplicação
├── App.jsx                  # Definição de rotas públicas e protegidas por perfil
├── styles/                  # CSS modularizado por responsabilidade
│   ├── index.css            # Índice único de estilos
│   ├── tokens.css           # Tokens de cor, sombra, tipografia e acessibilidade
│   ├── base.css             # Reset e elementos HTML base
│   ├── ui.css               # Componentes primitivos (botões, inputs, alertas, cartões, chips, toasts)
│   ├── layout.css           # Cabeçalho sticky, navegação, avatar e menu gaveta
│   ├── modais.css           # Modais, tabelas de dados (<dl>) e avaliação por estrelas
│   ├── mapas.css            # Estilos compartilhados do Leaflet, pinos, camadas e autocomplete
│   ├── responsividade.css   # Breakpoints consolidados (1024px, 960px, 768px, 640px, 560px)
│   └── redesign.css         # Camada visual laranja consolidada (Zé do Trampo)
├── services/                # Integrações HTTP e geoespaciais
│   ├── apiClient.js         # Cliente REST da API Zé do Trampo
│   ├── geoRotas.js          # GPS, cálculo Haversine, privacidade (~500m), OSRM e links externos
│   └── geocodificacao.js    # Consulta de CEP (BrasilAPI/ViaCEP), Nominatim e Photon
├── utils/                   # Utilitários puros e persistência local
│   ├── formatar.js          # Formatação de moeda, datas, duração, distância e CNPJ
│   ├── storageBusca.js      # Persistência de bairro e raio de busca
│   ├── storageAvaliados.js  # Controle de serviços avaliados
│   └── configuracoes.js     # Preferências locais de mapa, leitura e acessibilidade
├── context/                 # Contextos globais (AuthContext e ToastContext)
├── routes/                  # Guardas de rota (RotaProtegida e RotaPublica)
├── components/              # Componentes UI compartilhados (layout, ui, modais, mapa)
└── features/                # Módulos de tela organizados por domínio
    ├── auth/                # Login e Cadastro
    ├── conta/               # Perfil (Trabalhador/Empresa) e Configurações
    ├── trabalhador/         # BuscarServicos, DetalheServico e MeusServicos
    ├── empresa/             # EmpresaServicos, EmpresaDetalheServico e PublicarServico
    └── prefeitura/          # PainelPrefeitura, MapaTerritorialBairros e GraficosPrefeitura
```


## Redesign visual laranja

Este pacote inclui uma camada de redesign responsivo inspirada nas referências de interface JOBS, preservando a marca **Zé do Trampo** e a paleta laranja. As telas de autenticação, navegação, cartões, formulários, busca/mapa, publicação, perfis, gestão da empresa e painel municipal recebem ajustes visuais através de `src/styles/redesign.css` e estilos da autenticação. Os componentes React e fluxos originais da fonte mais recente foram preservados.

Para configurar o backend, copie `.env.example` para `.env` e ajuste `VITE_API_URL`. O backend não está incluído neste pacote.
