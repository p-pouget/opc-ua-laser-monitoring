import Bloc from "../components/Bloc";
import about from "../about.json"; // texte de la page : modifier ce fichier, puis reconstruire le front

// Une section peut contenir des paragraphes, une liste, des étapes numérotées ou un schéma.
function Section({ section }) {
  return (
    <Bloc titre={section.titre}>
      {section.paragraphes?.map((texte) => (
        <p key={texte} className="text-[#5E5E5E] max-w-3xl mb-3">
          {texte}
        </p>
      ))}
      {section.liste && (
        <ul className="list-disc pl-5 text-[#5E5E5E] max-w-3xl space-y-1">
          {section.liste.map((texte) => (
            <li key={texte}>{texte}</li>
          ))}
        </ul>
      )}
      {section.etapes && (
        <ol className="list-decimal pl-5 text-[#5E5E5E] max-w-3xl space-y-1">
          {section.etapes.map((texte) => (
            <li key={texte}>{texte}</li>
          ))}
        </ol>
      )}
      {section.schema && (
        <pre className="border border-black bg-[#F9F9F9] px-4 py-3 text-sm overflow-x-auto">{section.schema}</pre>
      )}
    </Bloc>
  );
}

export default function About() {
  return (
    <div className="px-4 md:px-24 py-8 md:py-12">
      <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-8">{about.titre}</h1>
      <p className="text-lg max-w-3xl mb-12">{about.intro}</p>
      {about.sections.map((section) => (
        <Section key={section.titre} section={section} />
      ))}
    </div>
  );
}
