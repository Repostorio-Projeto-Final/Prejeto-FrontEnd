export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <section className="auth__marca" aria-label="Apresentação Zé do Trampo">
        <div className="auth__marca-conteudo">
          <span className="auth__marca-nome">Zé do Trampo</span>
          <h1>Serviços perto de você, na hora.</h1>
          <p className="auth__lema">
            Conectando empresas e trabalhadores locais com agilidade, transparência e raio inteligente.
          </p>

          <ul className="auth__lista">
            <li>
              <span className="auth__ponto" aria-hidden="true" />
              <span>Empresas publicam, trabalhadores aceitam.</span>
            </li>
            <li>
              <span className="auth__ponto" aria-hidden="true" />
              <span>Só aparecem serviços dentro do seu raio.</span>
            </li>
            <li>
              <span className="auth__ponto" aria-hidden="true" />
              <span>Dados protegidos pela LGPD.</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="auth__form">{children}</section>
    </div>
  );
}
