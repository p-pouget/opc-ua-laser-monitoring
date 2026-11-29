import { NavLink } from "react-router-dom";
import { useState, useEffect } from "react";

const LIENS = [
  { to: "/", label: "En cours" },
  { to: "/historique", label: "Historique" },
  { to: "/programmes", label: "Programmes" },
  { to: "/a-propos", label: "À propos" },
];

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [machineId, setMachineId] = useState("");
  const burgerMenu = () => setIsMenuOpen(!isMenuOpen);

  useEffect(() => {
    async function getHealth() {
      try {
        const response = await fetch("/health");
        if (!response.ok) {
          throw new Error(`Erreur ${response.status} sur ${response.url}`);
        }
        const result = await response.json();
        setMachineId(result.machineId);
      } catch (e) {
        console.error(e.message); // le reste de la page signale déjà l'erreur
      }
    }
    getHealth();
  }, []);

  const lienClasse = ({ isActive }) =>
    `whitespace-nowrap border-b hover:border-black hover:text-black transition-colors duration-300 ${
      isActive ? "border-black text-black" : "border-transparent text-[#5E5E5E]"
    }`;

  return (
    <nav className="bg-[#F9F9F9] border-b border-black h-18 flex items-center justify-between px-4 md:px-24 w-full sticky top-0 z-50">
      <div className="flex items-center gap-4">
        <NavLink to="/" className="text-black font-semibold uppercase tracking-wide text-lg md:text-2xl whitespace-nowrap">
          Laser Monitoring.
        </NavLink>
        {machineId && (
          <span className="hidden xl:inline text-xs font-semibold uppercase tracking-wide text-[#5E5E5E] border border-black px-2 py-0.5">
            {machineId}
          </span>
        )}
      </div>

      <div className="hidden font-semibold text-sm uppercase md:flex items-center gap-6 lg:gap-10">
        {LIENS.map((lien) => (
          <NavLink key={lien.to} to={lien.to} end className={lienClasse}>
            {lien.label}
          </NavLink>
        ))}
      </div>

      {/* MENU BURGER*/}
      <button onClick={burgerMenu} className="md:hidden p-2 text-black hover:text-[#5E5E5E] transition-colors duration-300 z-51">
        {isMenuOpen ? (
          <span className="text-3xl font-semibold">X</span>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      <div
        className={`md:hidden absolute z-50 top-0 left-0 w-full h-screen bg-[#F9F9F9] flex flex-col items-center justify-center gap-14 transition-opacity duration-400 ${
          isMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        {LIENS.map((lien) => (
          <NavLink
            key={lien.to}
            to={lien.to}
            end
            onClick={burgerMenu}
            className="text-3xl font-semibold text-black uppercase tracking-widest hover:text-[#5E5E5E]"
          >
            {lien.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
