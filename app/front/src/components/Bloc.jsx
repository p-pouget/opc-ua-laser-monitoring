// Section titrée, accent noir à gauche comme sur le portfolio.
export default function Bloc({ titre, children }) {
  return (
    <section className="mb-10">
      <h2 className="border-l-2 border-black pl-4 mb-4 text-lg font-semibold uppercase tracking-wide">{titre}</h2>
      {children}
    </section>
  );
}
