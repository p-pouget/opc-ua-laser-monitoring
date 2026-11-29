// Pastille de statut. Seules couleurs de l'interface : vert (ok), rouge (défaut), orange (impactant, usage limité).
const TONS = {
  ok: "border-green-700 text-green-700",
  defaut: "border-red-700 text-red-700",
  impact: "border-orange-600 text-orange-600",
  neutre: "border-black text-black",
};

export default function Statut({ ton = "neutre", children }) {
  return (
    <span className={`inline-block border-2 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${TONS[ton]}`}>
      {children}
    </span>
  );
}
