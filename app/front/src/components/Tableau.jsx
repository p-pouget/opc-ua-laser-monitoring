// Tableau simple : colonnes = [{ titre, rendu(ligne) }]
export default function Tableau({ colonnes, lignes, cle }) {
  if (!lignes.length) {
    return <p className="text-sm text-[#5E5E5E] uppercase font-semibold">Aucune donnée</p>;
  }
  return (
    <div className="overflow-x-auto border border-black">
      <table className="w-full text-sm">
        <thead className="bg-[#F9F9F9] border-b border-black">
          <tr>
            {colonnes.map((colonne) => (
              <th key={colonne.titre} className="text-left px-3 py-2 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">
                {colonne.titre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={cle(ligne)} className="border-b border-[#E5E5E5] last:border-0">
              {colonnes.map((colonne) => (
                <td key={colonne.titre} className="px-3 py-2 align-top text-[#5E5E5E]">
                  {colonne.rendu(ligne)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
