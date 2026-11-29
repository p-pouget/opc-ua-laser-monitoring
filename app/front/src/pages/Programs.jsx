import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import StatutChargement from "../components/StatutChargement";
import Statut from "../components/Statut";
import Bloc from "../components/Bloc";
import Tableau from "../components/Tableau";
import { formatDateTime, formatDuration, formatValue, toIso } from "../utils/format";

const FINS = {
  ended: { label: "Terminé", ton: "ok" },
  aborted: { label: "Abandonné", ton: "defaut" },
};

function Fin({ endState }) {
  const fin = FINS[endState] ?? { label: "Non terminé", ton: "neutre" };
  return <Statut ton={fin.ton}>{fin.label}</Statut>;
}

function Chiffre({ label, children }) {
  return (
    <div className="border border-black bg-[#F9F9F9] px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] mb-1">{label}</p>
      <p className="text-xl font-semibold">{children}</p>
    </div>
  );
}

export default function Programs() {
  const [programmes, setProgrammes] = useState([]);
  const [saisie, setSaisie] = useState({ name: "", from: "", to: "" });
  const [rapport, setRapport] = useState();
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    async function getProgrammes() {
      try {
        const response = await fetch("/api/programs");
        if (!response.ok) {
          throw new Error(`Erreur ${response.status} sur ${response.url}`);
        }
        setProgrammes(await response.json());
      } catch (e) {
        console.error(e.message);
        toast.error("Impossible de charger la liste des programmes");
      }
    }
    getProgrammes();
  }, []);

  async function getRapport(e) {
    e.preventDefault();
    if (!saisie.name || !saisie.from || !saisie.to) {
      toast.error("Choisir un programme, une date de début et une date de fin");
      return;
    }
    try {
      setChargement(true);
      setRapport(undefined);
      const params = new URLSearchParams({ name: saisie.name, from: toIso(saisie.from), to: toIso(saisie.to) });
      const response = await fetch(`/api/programs/report?${params}`);
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Erreur ${response.status} sur ${response.url}`);
      }
      setRapport(await response.json());
    } catch (e) {
      console.error(e.message);
      toast.error(`Impossible de charger le rapport : ${e.message}`);
    } finally {
      setChargement(false);
    }
  }

  const champClasse = "border border-black bg-[#F9F9F9] px-3 py-2 text-sm text-black";
  const labelClasse = "text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] flex flex-col gap-1";
  const r = rapport?.summary;

  return (
    <div className="px-4 md:px-24 py-8 md:py-12">
      <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-10">Programmes</h1>

      <form onSubmit={getRapport} className="flex flex-col md:flex-row md:items-end gap-4 mb-10">
        <label className={labelClasse}>
          Programme
          <select value={saisie.name} onChange={(e) => setSaisie({ ...saisie, name: e.target.value })} className={champClasse}>
            <option value="">—</option>
            {programmes.map((nom) => (
              <option key={nom} value={nom}>
                {nom}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClasse}>
          Du
          <input type="datetime-local" value={saisie.from} onChange={(e) => setSaisie({ ...saisie, from: e.target.value })} className={champClasse} />
        </label>
        <label className={labelClasse}>
          Au
          <input type="datetime-local" value={saisie.to} onChange={(e) => setSaisie({ ...saisie, to: e.target.value })} className={champClasse} />
        </label>
        <button
          type="submit"
          className="text-xs md:text-sm font-semibold uppercase border-2 border-black px-4 py-2 hover:bg-black hover:text-white transition-colors duration-300"
        >
          Analyser
        </button>
      </form>

      {chargement && <StatutChargement />}

      {rapport && (
        <>
          <p className="text-sm text-[#5E5E5E] mb-8">
            <span className="font-semibold text-black uppercase">{rapport.name}</span> du {formatDateTime(rapport.from)} au{" "}
            {formatDateTime(rapport.to)}. Seuls les lancements commencés dans la période sont comptés.
          </p>

          <Bloc titre="Synthèse">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Chiffre label="Lancements">{r.launches}</Chiffre>
              <Chiffre label="Terminés">{r.ended}</Chiffre>
              <Chiffre label="Abandonnés">{r.aborted ? <span className="text-red-700">{r.aborted}</span> : 0}</Chiffre>
              <Chiffre label="Non terminés">{r.unfinished}</Chiffre>
              <Chiffre label="Temps brut cumulé">{formatDuration(r.grossRunTime)}</Chiffre>
              <Chiffre label="Temps net cumulé">{formatDuration(r.netRunTime)}</Chiffre>
              <Chiffre label="Usinage net cumulé">{formatDuration(r.netProcessingTime)}</Chiffre>
              <Chiffre label="Temps de tir laser">{r.beamOnTime === null ? "non disponible" : formatDuration(r.beamOnTime)}</Chiffre>
              <Chiffre label="Temps brut moyen">{formatDuration(r.averageGrossRunTime)}</Chiffre>
              <Chiffre label="Usinage net moyen">{formatDuration(r.averageNetProcessingTime)}</Chiffre>
              <Chiffre label="Arrêts">
                {r.stops} <span className="text-xs text-[#5E5E5E] font-normal">dont {r.operatorStops} opérateur, {r.malfunctionStops} défaut</span>
              </Chiffre>
              <Chiffre label="Alarmes">{r.alarmCount ? <span className="text-red-700">{r.alarmCount}</span> : 0}</Chiffre>
            </div>
          </Bloc>

          <Bloc titre="Lancements">
            <Tableau
              cle={(run) => run.start}
              lignes={rapport.runs}
              colonnes={[
                { titre: "Début", rendu: (run) => formatDateTime(run.start) },
                { titre: "Fin", rendu: (run) => formatDateTime(run.end) },
                { titre: "État de fin", rendu: (run) => <Fin endState={run.endState} /> },
                { titre: "Temps brut", rendu: (run) => formatDuration(run.grossRunTime) },
                { titre: "Temps net", rendu: (run) => formatDuration(run.netRunTime) },
                { titre: "Usinage net", rendu: (run) => formatDuration(run.netProcessingTime) },
                { titre: "Arrêts", rendu: (run) => run.stops },
                { titre: "Alarmes", rendu: (run) => run.alarmCount },
              ]}
            />
          </Bloc>

          <Bloc titre="Alarmes les plus fréquentes">
            <Tableau
              cle={(a) => `${a.alarmIdentifier}-${a.message}`}
              lignes={rapport.topAlarms}
              colonnes={[
                { titre: "Identifiant", rendu: (a) => formatValue(a.alarmIdentifier) },
                { titre: "Message", rendu: (a) => <span className="text-black">{formatValue(a.message)}</span> },
                { titre: "Nombre", rendu: (a) => a.count },
              ]}
            />
          </Bloc>

          <Bloc titre="Alarmes de la période">
            <Tableau
              cle={(a) => a.id}
              lignes={rapport.alarms}
              colonnes={[
                { titre: "Heure", rendu: (a) => formatDateTime(a.source_ts ?? a.time) },
                { titre: "Identifiant", rendu: (a) => formatValue(a.alarm_identifier) },
                { titre: "Message", rendu: (a) => <span className="text-black">{formatValue(a.message)}</span> },
                { titre: "Gravité", rendu: (a) => formatValue(a.severity) },
              ]}
            />
          </Bloc>
        </>
      )}
    </div>
  );
}
