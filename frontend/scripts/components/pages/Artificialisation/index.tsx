import React from "react";
import Loader from "@components/ui/Loader";
import { LandDetailResultType } from "@services/types/land";
import Triptych from "@components/ui/Triptych";
import { TopBarContent } from "@components/layout/TopBarContent";
import { OcsgeDrawerProvider, useOcsgeDrawer } from "@components/features/ocsge/OcsgeDrawerContext";
import { ArtificialisationProvider, useArtificialisationContext } from "./context/ArtificialisationContext";
import { ArtifControls } from "./components/ArtifControls";
import {
  ArtifKpiCards,
  ArtifNetFlux,
  ArtifZonage,
  ArtifRepartition,
  ArtifFluxDetail,
  ArtifChildLands,
  ArtifExplorer,
  ArtifCalculation,
} from "./components";

interface ArtificialisationProps {
  landData: LandDetailResultType;
}

const ArtificialisationPageContent: React.FC = () => {
  const ocsgeDrawer = useOcsgeDrawer();

  return (
    <>
    <TopBarContent>
      <ArtifControls />
    </TopBarContent>
    <div className="fr-container--fluid fr-p-3w">
      <Triptych
        className="fr-mb-5w"
        definition={{
          preview: <>L'artificialisation est définie dans l'article 192 de la loi Climat et Résilience comme <q>l'altération durable de tout ou partie des fonctions écologiques d'un sol, en particulier de ses fonctions biologiques, hydriques et climatiques, ainsi que de son potentiel agronomique par son occupation ou son usage.</q></>,
          content: (
            <>
              <p>L'artificialisation est définie dans l'<a href="https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000043957221" target="_blank" rel="noopener noreferrer" title="article 192 de la loi Climat et Résilience - nouvelle fenêtre">article 192 de la loi Climat et Résilience</a> comme <q><strong>l'altération durable de tout ou partie des fonctions écologiques d'un sol</strong>, en particulier de ses fonctions biologiques, hydriques et climatiques, ainsi que de son potentiel agronomique par son occupation ou son usage.</q></p>
              <p>Les effets de l’artificialisation sont nombreux : perte de biodiversité, réduction de la capacité des sols à absorber l'eau, contribution au réchauffement climatique ...</p>
            </>
          ),
        }}
        donnees={{
          preview: "La mesure nationale de l'artificialisation d'un territoire repose sur l'OCS GE (Occupation du Sol à Grande Échelle), base de données de référence pour la description de l'occupation du sol.",
          content: null,
        }}
        cadreReglementaire={{
          preview: "Afin de préserver les sols naturels, agricoles et forestiers, la loi Climat et Résilience fixe à partir du 1er janvier 2031 un cap clair : atteindre l'équilibre entre les surfaces artificialisées et désartificialisées, c'est-à-dire un objectif de « zéro artificialisation nette » des sols, à horizon 2050.",
          content: (
            <>
              <p>Afin de préserver les sols naturels, agricoles et forestiers, la loi Climat et Résilience fixe à partir du 1<sup>er</sup> janvier 2031 un cap clair : <strong>atteindre l'équilibre entre les surfaces artificialisées et désartificialisées</strong>, c'est-à-dire un objectif de « zéro artificialisation nette » des sols, à horizon 2050.</p>
            </>
          ),
        }}
        onDonneesClick={ocsgeDrawer?.openDrawer}
      />
      <ArtifKpiCards />
      <ArtifNetFlux />
      <ArtifZonage />
      <ArtifFluxDetail />
      <ArtifChildLands />
      <ArtifRepartition />
      <ArtifExplorer />
      <ArtifCalculation />
    </div>
    </>
  );
};

const ArtificialisationContent: React.FC = () => {
  const { isLoading, error, name, millesimes, isInterdepartemental } = useArtificialisationContext();

  if (isLoading) {
    return <Loader wrap={true} />;
  }

  if (error) {
    return <div role="alert" aria-live="assertive">Erreur : {String(error)}</div>;
  }

  return (
    <OcsgeDrawerProvider millesimes={millesimes} territoryName={name} isInterdepartemental={isInterdepartemental}>
      <ArtificialisationPageContent />
    </OcsgeDrawerProvider>
  );
};

export const Artificialisation: React.FC<ArtificialisationProps> = ({ landData }) => {
  if (!landData) {
    return <div role="status" aria-live="polite">Données non disponibles</div>;
  }

  return (
    <ArtificialisationProvider landData={landData}>
      <ArtificialisationContent />
    </ArtificialisationProvider>
  );
};
