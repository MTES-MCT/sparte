/**
 * Article de Zéro Logement Vacant qui fixe les définitions et les limites des données de
 * vacance reprises sur cette page : « Combien y a-t-il de logements vacants en France ? ».
 */
export const ZLV_ARTICLE_URL =
  "https://zerologementvacant.beta.gouv.fr/blog-et-actualites/combien-logements-vacants-france/";

/** Présentation de la plateforme Zéro Logement Vacant, à laquelle l'article renvoie. */
export const ZLV_PLATEFORME_URL =
  "https://zerologementvacant.beta.gouv.fr/zero-logement-vacant/la-plateforme/";

/**
 * Guide de Zéro Logement Vacant vers lequel l'article renvoie pour fiabiliser les données
 * LOVAC. Il précise aussi qu'un millésime décrit la situation au 1er janvier de l'année N-1.
 */
export const ZLV_FIABILISATION_URL =
  "https://zerologementvacant.beta.gouv.fr/lutter-contre-la-vacance/outils-de-lutte-contre-la-vacance/fiabiliser-les-donnees-doccupation-pour-lutter-efficacement-contre-les-logements-vacants/";

/**
 * Jeu de données LOVAC ouvert (logements vacants du parc privé par commune, département et
 * région), cité par l'article. Lien par identifiant : l'adresse lisible change à chaque millésime.
 */
export const LOVAC_OPEN_DATA_URL = "https://www.data.gouv.fr/datasets/61816c6e23197bb34835228e/";

/**
 * Page LOVAC du portail Datafoncier du Cerema : données LOVAC détaillées par logement, celles qui
 * alimentent Zéro Logement Vacant, réservées aux collectivités territoriales à fiscalité propre,
 * aux services de l'État et à l'Anah, sur demande d'accès (la même que pour Zéro Logement Vacant,
 * d'après le jeu de données LOVAC de data.gouv.fr).
 */
export const DATAFONCIER_LOVAC_URL = "https://datafoncier.cerema.fr/lovac";

/**
 * Présentation du répertoire des logements locatifs des bailleurs sociaux (RPLS) par le SDES,
 * qui le tient : déclaration annuelle obligatoire des bailleurs sociaux, situation au 1er janvier.
 */
export const RPLS_SDES_URL =
  "https://www.statistiques.developpement-durable.gouv.fr/repertoire-des-logements-locatifs-des-bailleurs-sociaux-rpls";


/**
 * Définitions des concepts du recensement de la population (INSEE). La définition du logement
 * vacant donnée dans la section du recensement en reprend les cinq cas.
 */
export const INSEE_DEFINITIONS_RECENSEMENT_URL = "https://www.insee.fr/fr/information/2383278";
