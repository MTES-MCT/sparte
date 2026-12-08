import React, { useState, ReactNode } from "react";
import styled from "styled-components";
import { theme } from "@theme";
import Drawer from "@components/ui/Drawer";

type SectionKey = "definition" | "donnees" | "reglementation";

export interface TriptychSection {
  content: ReactNode;
  preview?: string;
}

interface TriptychProps {
  definition: TriptychSection;
  donnees: TriptychSection;
  cadreReglementaire?: TriptychSection;
  className?: string;
  onDonneesClick?: () => void;
}

interface SectionConfig {
  key: SectionKey;
  title: string;
  icon: string;
}

/*
Trois tuiles DSFR (fr-tile, petite taille, cliquables sur toute leur surface par fr-enlarge-button)
qui ouvrent chacune un panneau d'explication.
*/
const TileButton = styled.button`
  font: inherit;
  color: inherit;
  text-align: left;
`;

const Pictogram = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-action-high-blue-france);
`;

const Preview = styled.p`
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const DrawerContent = styled.div`
  p,
  ul,
  li {
    font-size: ${theme.fontSize.sm};
    line-height: 1.7;
    margin-bottom: ${theme.spacing.sm};

    &:last-child {
      margin-bottom: 0;
    }
  }

  ul {
    padding-left: ${theme.spacing.lg};
  }

`;

const SECTIONS_CONFIG: SectionConfig[] = [
  { key: "definition", title: "Définition", icon: "fr-icon-book-2-line" },
  { key: "donnees", title: "Données", icon: "fr-icon-database-line" },
  { key: "reglementation", title: "Réglementation", icon: "fr-icon-shield-line" },
];

const Triptych: React.FC<TriptychProps> = ({
  definition,
  donnees,
  cadreReglementaire,
  className,
  onDonneesClick,
}) => {
  const [openSection, setOpenSection] = useState<SectionKey | null>(null);

  const sections: Record<SectionKey, TriptychSection | undefined> = {
    definition,
    donnees,
    reglementation: cadreReglementaire,
  };

  const visibleSections = SECTIONS_CONFIG.filter((s) => sections[s.key]);
  const activeSection = openSection ? sections[openSection] : null;
  const activeConfig = SECTIONS_CONFIG.find((s) => s.key === openSection);

  return (
    <>
      <div className={["fr-grid-row fr-grid-row--gutters", className ?? ""].filter(Boolean).join(" ")}>
        {visibleSections.map((config) => {
          const section = sections[config.key]!;
          return (
            <div key={config.key} className="fr-col-12 fr-col-md">
              <div className="fr-tile fr-tile--sm fr-tile--horizontal fr-enlarge-button">
                <div className="fr-tile__body">
                  <div className="fr-tile__content">
                    <h2 className="fr-tile__title">
                      <TileButton
                        type="button"
                        onClick={() => {
                          if (config.key === "donnees" && onDonneesClick) {
                            onDonneesClick();
                          } else {
                            setOpenSection(config.key);
                          }
                        }}
                        aria-label={`Ouvrir ${config.title}`}
                      >
                        {config.title}
                      </TileButton>
                    </h2>
                    {section.preview && (
                      <Preview className="fr-tile__desc">{section.preview}</Preview>
                    )}
                    <p className="fr-tile__detail">En savoir plus</p>
                  </div>
                </div>
                <div className="fr-tile__header">
                  <Pictogram className="fr-tile__pictogram">
                    <span className={`${config.icon} fr-icon--lg`} aria-hidden="true" />
                  </Pictogram>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Drawer
        isOpen={openSection !== null}
        title={activeConfig?.title ?? ""}
        onClose={() => setOpenSection(null)}
      >
        <DrawerContent>{activeSection?.content}</DrawerContent>
      </Drawer>
    </>
  );
};

export default Triptych;
