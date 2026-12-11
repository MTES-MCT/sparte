import React from 'react';
import styled from 'styled-components';
import { theme } from '@theme';
import Tag from '@components/ui/Tag';

const Container = styled.div<{ $displayMode: 'tag' | 'text' }>`
  display: flex;
  align-items: ${props => props.$displayMode === 'tag' ? 'center' : 'flex-start'};
  gap: ${theme.spacing.sm};
`;

const TagsContainer = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
`;

const TextContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing.sm};
`;

export const SOURCES_DETAILS: Record<string, { label: string; html: string }> = {
  insee: {
    label: 'INSEE',
    html: `Historique des populations communales issues des recensements de la population (1876-2021) produits et diffusés par l'INSEE.<br/>Les données de population "estimée" ont été réalisées en utilisant une moyenne, permettant de projeter les tendances des années précédentes.`
  },
  insee_logement: {
    label: 'INSEE',
    html: `Recensements de la population de 2011, 2016 et 2022 produits et diffusés par l'INSEE (base «&nbsp;Dossier complet&nbsp;») : ensemble des logements et logements vacants recensés.`
  },
  majic: {
    label: 'Cerema',
    html: `Données d'évolution des fichiers fonciers produits et diffusés par le Cerema depuis le 1<sup>er</sup> janvier 2011 à partir des fichiers MAJIC (Mise A Jour de l'Information Cadastrale) de la DGFIP. Le dernier millésime de 2024 est la photographie du territoire au 1<sup>er</sup> janvier 2025, intégrant les évolutions réalisées au cours de l'année 2024.`
  },
  gpu: {
    label: 'GPU',
    html: `Zonages d'Urbanisme issus du Géoportail de l'Urbanisme (GPU) en date de juin 2023 : <a href='https://www.geoportail-urbanisme.gouv.fr/' target='_blank' rel='noopener'>https://www.geoportail-urbanisme.gouv.fr/</a>`
  },
  lovac: {
    label: 'LOVAC',
    html: `Base LOVAC des logements vacants du parc privé, produite chaque année par le Cerema à partir de sources fiscales et destinée à un usage opérationnel. Un millésime décrit la situation au 1<sup>er</sup> janvier de l'année précédente. Seuls les logements vacants depuis plus de deux ans sont repris ici, pour un seul millésime : des ruptures statistiques entre les derniers millésimes rendent difficile le suivi d'une année sur l'autre. <a href='https://www.data.gouv.fr/datasets/61816c6e23197bb34835228e/' target='_blank' rel='noopener'>Accéder aux données</a>`
  },
  ocsge: {
    label: 'OCS GE',
    html: `Données d'OCcupation des Sols à Grande Echelle (OCS GE) de l'IGN.`
  },
  rpls: {
    label: 'RPLS',
    html: `Répertoire des logements locatifs des bailleurs sociaux (RPLS), tenu par le service statistique du ministère de la Transition écologique (SDES). Un millésime décrit le parc au 1<sup>er</sup> janvier de l'année.`
  },
  cartofriches: {
    label: 'Cartofriches',
    html: `Cartofriches utilise des données nationales (BASIAS et BASOL1, appels à projets...) pour assurer une pré-identification des friches sur tout le territoire. Il a vocation à consolider ce recensement avec la participation des acteurs locaux au plus près du terrain, en intégrant les données des observatoires locaux et des études de recensement portées par des acteurs de l'aménagement. <a href='https://cartofriches.cerema.fr/cartofriches/' target='_blank' rel='noopener'>En savoir plus</a>`
  }
};

interface ChartDataSourceProps {
  sources: (keyof typeof SOURCES_DETAILS)[];
  displayMode?: 'tag' | 'text';
}

const ChartDataSource: React.FC<ChartDataSourceProps> = ({ sources, displayMode = 'tag' }) => {
  if (!sources || sources.length === 0) return null;

  return (
    <Container $displayMode={displayMode}>
      {displayMode === 'text' ? (
        <TextContainer>
          {sources.map((src) => {
            const source = SOURCES_DETAILS[src];
            if (!source) return null;
            return (
              <p key={src} className="fr-text--xs fr-mb-0" dangerouslySetInnerHTML={{ __html: source.html }} />
            );
          })}
        </TextContainer>
      ) : (
        <TagsContainer>
          {sources.map((src) => {
            const source = SOURCES_DETAILS[src];
            if (!source) return null;
            return (
              <Tag key={src} size="sm" icon="bi bi-database">
                {source.label}
              </Tag>
            );
          })}
        </TagsContainer>
      )}
    </Container>
  );
};

export default ChartDataSource;
