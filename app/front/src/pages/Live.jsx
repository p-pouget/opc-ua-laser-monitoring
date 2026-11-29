import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import StatutChargement from "../components/StatutChargement";
import Statut from "../components/Statut";
import Bloc from "../components/Bloc";
import Tableau from "../components/Tableau";
import { formatDateTime, formatDuration, formatValue, isBad } from "../utils/format";

const REFRESH_MS = 2000;

// NodeIds TRUMPF
const PROGRAM_STATES = [
  { id: "35.Running", label: "En marche", ton: "ok" },
  { id: "35.StoppedOperator", label: "Arrêt opérateur", ton: "impact" },
  { id: "35.StoppedMalfunction", label: "Arrêt sur défaut", ton: "defaut" },
  { id: "35.Stopped", label: "Arrêté", ton: "neutre" },
  { id: "35.Aborted", label: "Abandonné", ton: "defaut" },
  { id: "35.Ended", label: "Terminé", ton: "neutre" },
  { id: "35.Reentry", label: "Reprise", ton: "neutre" },
];
const OPERATION_STATES = [
  { id: "50", label: "Démarrage", ton: "neutre" },
  { id: "51", label: "Sous tension", ton: "neutre" },
  { id: "52", label: "Prête", ton: "ok" },
  { id: "53", label: "Active", ton: "ok" },
  { id: "54", label: "Interrompue", ton: "impact" },
  { id: "55", label: "Arrêt en cours", ton: "neutre" },
  { id: "56", label: "Hors tension", ton: "neutre" },
];
const MODES = [
  { id: "64", label: "Auto", ton: "neutre" },
  { id: "65", label: "Jog", ton: "neutre" },
  { id: "66", label: "MDA", ton: "neutre" },
];
const SAFETY = ["69", "70", ...Array.from({ length: 24 }, (_, i) => String(73 + i))];

// Parmi des booléens exclusifs, celui qui est vrai le plus récemment.
function currentState(signals, states) {
  let found = null;
  for (const state of states) {
    const signal = signals[state.id];
    if (signal?.value === true && (!found || new Date(signal.time) > new Date(found.signal.time))) {
      found = { ...state, signal };
    }
  }
  return found;
}

// Dernier segment du nom enregistré : Machine/SafetyDevices/Status/SafetyDoor1 → SafetyDoor1
function shortName(signal) {
  return signal.name.split("/").pop();
}

function Valeur({ signal, rendu = formatValue }) {
  if (!signal || isBad(signal.statusCode)) {
    return <span className="text-[#5E5E5E]">non disponible</span>;
  }
  return <span className="text-black">{rendu(signal.value)}</span>;
}

function Champ({ label, children }) {
  return (
    <div className="border border-black bg-[#F9F9F9] px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] mb-1">{label}</p>
      <div className="text-sm font-semibold">{children}</div>
    </div>
  );
}

function EtatCourant({ state }) {
  if (!state) return <span className="text-[#5E5E5E]">—</span>;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Statut ton={state.ton}>{state.label}</Statut>
      <span className="text-xs text-[#5E5E5E] font-normal">depuis {formatDateTime(state.signal.time)}</span>
    </span>
  );
}

// Valeur structurée (liste de structs TRUMPF) : une ligne clé / valeur par champ
function Structure({ signal }) {
  if (!signal || isBad(signal.statusCode) || !signal.value) {
    return <p className="text-sm text-[#5E5E5E]">non disponible</p>;
  }
  const items = Array.isArray(signal.value) ? signal.value : [signal.value];
  if (!items.length) return <p className="text-sm text-[#5E5E5E]">Aucune</p>;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((item, i) => (
        <dl key={i} className="border border-black bg-[#F9F9F9] px-4 py-3 text-sm grid grid-cols-2 gap-x-4 gap-y-1">
          {Object.entries(item).map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] break-all">{key}</dt>
              <dd className="break-all">{formatValue(value)}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}

export default function Live() {
  const [live, setLive] = useState();
  const [liveErreur, setLiveErreur] = useState(false);

  useEffect(() => {
    async function getLive() {
      try {
        const response = await fetch("/api/live");

        if (!response.ok) {
          throw new Error(`Erreur ${response.status} sur ${response.url}`); // throw new Error envoi direct vers le catch
        }
        const result = await response.json();
        setLive(result);
        setLiveErreur(false);
      } catch (e) {
        console.error(e.message);
        setLiveErreur(true);
        toast.error("Impossible de charger l'état de la machine", { toastId: "live" }); // toastId : un seul toast malgré le rafraîchissement
      }
    }

    getLive();
    const timer = setInterval(getLive, REFRESH_MS);
    return () => clearInterval(timer); // arrêt du rafraîchissement en quittant la page
  }, []);

  if (liveErreur) return false;
  if (!live) {
    return (
      <div className="px-4 md:px-24">
        <StatutChargement />
      </div>
    );
  }

  const s = live.signals;
  const connected = live.collector?.state === "connected";

  return (
    <div className="px-4 md:px-24 py-8 md:py-12">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight">En cours</h1>
        <div className="flex flex-col md:items-end gap-1 text-sm">
          <span className="flex items-center gap-2">
            {live.collector ? (
              <Statut ton={connected ? "ok" : "defaut"}>{connected ? "Collecteur connecté" : "Collecteur déconnecté"}</Statut>
            ) : (
              <Statut>Collecteur : aucun état</Statut>
            )}
            {live.collector && <span className="text-xs text-[#5E5E5E]">depuis {formatDateTime(live.collector.time)}</span>}
          </span>
          {!connected && live.collector?.detail && <span className="text-xs text-[#5E5E5E]">{live.collector.detail}</span>}
          <span className="text-xs text-[#5E5E5E]">Dernière donnée reçue : {formatDateTime(live.lastDataTime)}</span>
        </div>
      </div>

      <Bloc titre="Programme">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Champ label="Nom"><Valeur signal={s["32"]} /></Champ>
          <Champ label="État"><EtatCourant state={currentState(s, PROGRAM_STATES)} /></Champ>
          <Champ label="Override d'avance"><Valeur signal={s["33"]} rendu={(v) => `${v} %`} /></Champ>
          <Champ label="Temps brut"><Valeur signal={s["43.GrossRunTime"]} rendu={formatDuration} /></Champ>
          <Champ label="Temps net"><Valeur signal={s["43.NetRunTime"]} rendu={formatDuration} /></Champ>
          <Champ label="Temps d'usinage net"><Valeur signal={s["43.NetProcessingTime"]} rendu={formatDuration} /></Champ>
          <Champ label="Fin estimée"><Valeur signal={s["43.EstimatedProgramEndTime"]} rendu={formatDateTime} /></Champ>
          <Champ label="Message opérateur"><Valeur signal={s["150"]} /></Champ>
        </div>
      </Bloc>

      <Bloc titre="Ordre de fabrication">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Champ label="Programme du plan"><Valeur signal={s["8"]} /></Champ>
          <Champ label="Ordre"><Valeur signal={s["14"]} /></Champ>
          <Champ label="Lot"><Valeur signal={s["16"]} /></Champ>
          <Champ label="Package"><Valeur signal={s["15"]} /></Champ>
          <Champ label="Quantité"><Valeur signal={s["13"]} /></Champ>
        </div>
      </Bloc>

      <Bloc titre="Machine">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Champ label="État de fonctionnement"><EtatCourant state={currentState(s, OPERATION_STATES)} /></Champ>
          <Champ label="Mode"><EtatCourant state={currentState(s, MODES)} /></Champ>
          <Champ label="Laser prêt"><Valeur signal={s["61"]} /></Champ>
          <Champ label="Temps de tir net"><Valeur signal={s["59"]} rendu={formatDuration} /></Champ>
        </div>
      </Bloc>

      <Bloc titre={`Alarmes actives (${live.activeAlarms.length})`}>
        <Tableau
          cle={(alarme) => alarme.id}
          lignes={live.activeAlarms}
          colonnes={[
            { titre: "Heure", rendu: (a) => formatDateTime(a.source_ts ?? a.time) },
            { titre: "Identifiant", rendu: (a) => formatValue(a.alarm_identifier) },
            { titre: "Message", rendu: (a) => <span className="text-black">{formatValue(a.message)}</span> },
            { titre: "Gravité", rendu: (a) => formatValue(a.severity) },
            { titre: "Source", rendu: (a) => formatValue(a.source_name) },
          ]}
        />
      </Bloc>

      <Bloc titre="Sécurité">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {SAFETY.filter((id) => s[id]).map((id) => (
            <Champ key={id} label={shortName(s[id])}>
              {id === "69" && s[id].value === true ? (
                <Statut ton="defaut">Oui</Statut>
              ) : id === "70" && s[id].value === true ? (
                <Statut ton="impact">Oui</Statut>
              ) : (
                <Valeur signal={s[id]} />
              )}
            </Champ>
          ))}
        </div>
      </Bloc>

      <Bloc titre="Tôle (technologie)">
        <Structure signal={s["147"]} />
      </Bloc>

      <Bloc titre="Messages en attente">
        <Structure signal={s["98"]} />
      </Bloc>
    </div>
  );
}
