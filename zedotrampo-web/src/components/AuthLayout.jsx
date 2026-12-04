export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <section className="auth__marca">
        <h1>Zé do Trampo</h1>
        <p className="auth__lema">Serviços perto de você, na hora.</p>
        <ul>
          <li>Empresas publicam, trabalhadores aceitam.</li>
          <li>Só aparecem serviços dentro do seu raio.</li>
          <li>Dados protegidos pela LGPD.</li>
        </ul>
      </section>
      <section className="auth__form">{children}</section>
    </div>
  );
}
