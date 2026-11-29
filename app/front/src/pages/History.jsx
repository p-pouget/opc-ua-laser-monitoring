import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import StatutChargement from "../components/StatutChargement";
import Statut from "../components/Statut";
import Tableau from "../components/Tableau";
import { formatDateTime, formatValue, formatStatus, isBad, toIso } from "../utils/format";

function StatutCollecteur({ state }) {
  return <Statut ton={state === "connected" ? "ok" : "defaut"}>{state}</Statut>;
}

// active = 1 et retain = 1 : alarme activée ; active = 0 : désactivée ; active = 1 et retain = 0 : message ponctuel
function StatutAlarme({ ligne }) {
  if (ligne.active && ligne.retain) return <Statut ton="defaut">Activée</Statut>;
  if (ligne.active) return <Statut>Message</Statut>;
  return <Statut>Désactivée</Statut>;
}

function StatutCode({ code }) {
  return <span className={isBad(code) ? "text-red-700" : ""}>{formatStatus(code)}</span>;
}

// Résumé d'une ligne pour l'onglet "Dernières entrées"
function detail(ligne) {
  if (ligne.table === "signal_values") return `${ligne.name} = ${formatValue(ligne.value)}`;
  if (ligne.table === "alarm_events") return `${formatValue(ligne.alarm_identifier)} — ${formatValue(ligne.message)}`;
  return ligne.detail ?? "";
}

const ONGLETS = [
  {
    id: "latest",
    label: "Dernières entrées",
    url: "/api/history/latest",
    colonnes: [
      { titre: "Heure", rendu: (l) => formatDateTime(l.time) },
      { titre: "Table", rendu: (l) => l.table },
      {
        titre: "État",
        rendu: (l) =>
          l.table === "collector_status" ? (
            <StatutCollecteur state={l.state} />
          ) : l.table === "alarm_events" ? (
            <StatutAlarme ligne={l} />
          ) : (
            <StatutCode code={l.status_code} />
          ),
      },
      { titre: "Détail", rendu: (l) => <span className="text-black">{detail(l)}</span> },
    ],
  },
  {
    id: "collector-status",
    label: "collector_status",
    url: "/api/history/collector-status",
    colonnes: [
      { titre: "Heure", rendu: (l) => formatDateTime(l.time) },
      { titre: "État", rendu: (l) => <StatutCollecteur state={l.state} /> },
      { titre: "Détail", rendu: (l) => formatValue(l.detail) },
    ],
  },
  {
    id: "alarm-events",
    label: "alarm_events",
    url: "/api/history/alarm-events",
    colonnes: [
      { titre: "Heure", rendu: (l) => formatDateTime(l.time) },
      { titre: "Heure source", rendu: (l) => formatDateTime(l.source_ts) },
      { titre: "Identifiant", rendu: (l) => formatValue(l.alarm_identifier) },
      { titre: "Message", rendu: (l) => <span className="text-black">{formatValue(l.message)}</span> },
      { titre: "Gravité", rendu: (l) => formatValue(l.severity) },
      { titre: "État", rendu: (l) => <StatutAlarme ligne={l} /> },
      { titre: "Source", rendu: (l) => formatValue(l.source_name) },
    ],
  },
  {
    id: "signal-values",
    label: "signal_values",
    url: "/api/history/signal-values",
    colonnes: [
      { titre: "Heure", rendu: (l) => formatDateTime(l.time) },
      { titre: "Nœud", rendu: (l) => l.node_id },
      { titre: "Nom", rendu: (l) => l.name },
      { titre: "Valeur", rendu: (l) => <span className="text-black break-all">{formatValue(l.value)}</span> },
      { titre: "Statut", rendu: (l) => <StatutCode code={l.status_code} /> },
      { titre: "Heure source", rendu: (l) => formatDateTime(l.source_ts) },
    ],
  },
];

export default function History() {
  const [ongletId, setOngletId] = useState("latest");
  const [page, setPage] = useState(1);
  const [periode, setPeriode] = useState({ from: "", to: "" }); // saisie en cours
  const [filtre, setFiltre] = useState({ from: "", to: "" }); // période appliquée
  const [donnees, setDonnees] = useState();
  const [donneesErreur, setDonneesErreur] = useState(false);

  const onglet = ONGLETS.find((o) => o.id === ongletId);

  useEffect(() => {
    async function getDonnees() {
      try {
        setDonnees(undefined);
        const params = new URLSearchParams();
        if (ongletId !== "latest") {
          params.set("page", page);
          if (filtre.from) params.set("from", toIso(filtre.from));
          if (filtre.to) params.set("to", toIso(filtre.to));
        }
        const response = await fetch(`${onglet.url}?${params}`);

        if (!response.ok) {
          throw new Error(`Erreur ${response.status} sur ${response.url}`);
        }
        const result = await response.json();
        setDonnees(Array.isArray(result) ? { rows: result } : result); // latest renvoie un tableau, les tables une page
        setDonneesErreur(false);
      } catch (e) {
        console.error(e.message);
        setDonneesErreur(true);
        toast.error("Impossible de charger l'historique");
      }
    }
    getDonnees();
  }, [ongletId, page, filtre, onglet.url]);

  function changerOnglet(id) {
    setDonnees(undefined); // les lignes de l'onglet précédent n'ont pas les colonnes du nouvel onglet
    setOngletId(id);
    setPage(1);
  }

  function appliquerPeriode(e) {
    e.preventDefault();
    setPage(1);
    setFiltre(periode);
  }

  const pages = donnees?.total !== undefined ? Math.max(1, Math.ceil(donnees.total / donnees.pageSize)) : 1;

  return (
    <div className="px-4 md:px-24 py-8 md:py-12">
      <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-10">Historique</h1>

      <div className="flex flex-wrap gap-6 border-b border-black mb-6">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            onClick={() => changerOnglet(o.id)}
            className={`pb-2 -mb-px text-sm font-semibold uppercase tracking-wide border-b-2 transition-colors duration-300 ${
              o.id === ongletId ? "border-black text-black" : "border-transparent text-[#5E5E5E] hover:text-black"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      {ongletId !== "latest" && (
        <form onSubmit={appliquerPeriode} className="flex flex-col md:flex-row md:items-end gap-4 mb-6">
          <label className="text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] flex flex-col gap-1">
            Du
            <input
              type="datetime-local"
              value={periode.from}
              onChange={(e) => setPeriode({ ...periode, from: e.target.value })}
              className="border border-black bg-[#F9F9F9] px-3 py-2 text-sm text-black"
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] flex flex-col gap-1">
            Au
            <input
              type="datetime-local"
              value={periode.to}
              onChange={(e) => setPeriode({ ...periode, to: e.target.value })}
              className="border border-black bg-[#F9F9F9] px-3 py-2 text-sm text-black"
            />
          </label>
          <button
            type="submit"
            className="text-xs md:text-sm font-semibold uppercase border-2 border-black px-4 py-2 hover:bg-black hover:text-white transition-colors duration-300"
          >
            Appliquer
          </button>
        </form>
      )}

      {donneesErreur ? (
        false
      ) : donnees ? (
        <>
          <Tableau cle={(l) => `${l.table ?? ongletId}-${l.id}`} lignes={donnees.rows} colonnes={onglet.colonnes} />
          {donnees.total !== undefined && (
            <div className="flex items-center justify-between mt-4 text-sm">
              <span className="text-[#5E5E5E]">
                Page {donnees.page} / {pages} — {donnees.total} lignes
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                  className="text-xs font-semibold uppercase border-2 border-black px-4 py-2 hover:bg-black hover:text-white transition-colors duration-300 disabled:opacity-30 disabled:pointer-events-none"
                >
                  Précédent
                </button>
                <button
                  onClick={() => setPage(page + 1)}
                  disabled={page >= pages}
                  className="text-xs font-semibold uppercase border-2 border-black px-4 py-2 hover:bg-black hover:text-white transition-colors duration-300 disabled:opacity-30 disabled:pointer-events-none"
                >
                  Suivant
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <StatutChargement />
      )}
    </div>
  );
}
