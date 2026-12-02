import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { isRejectedWithValue, Middleware } from "@reduxjs/toolkit";
import getCsrfToken from "@utils/csrf";
import { showAuthRequiredToast } from "@components/ui/Toast";
import { UserLandPreferenceResultType } from "./types/project";
import { UseLandDetailType } from "./types/land";
import { ArtifZonageIndexType } from "./types/artif_zonage";
import { UseLandFrichesStatutType } from "./types/land_friches_statut";
import { UseLandFrichesType } from "./types/land_friches";
import { UseEnvTypes } from "./types/env";
import {
	ReportDraft,
	ReportDraftListItem,
	CreateReportDraftPayload,
	UpdateReportDraftPayload,
	ReportTypeOption,
} from "./types/reportDraft";

export const NATIONAL_MAP_FORMAT_VERSION = 8;

export type NationalMapFeature = {
	type: "Feature";
	// `zone` sert au placement (HEXAGONE, CORSE ou code de la région d'outre-mer),
	// `region` est le code INSEE de la région contenant le territoire
	properties: { land_id: string; land_type: string; name: string; has_conso: boolean; zone: string; region: string };
	geometry: { type: string; coordinates: unknown };
};

export type NationalMapInset = {
	zone: string;
	name: string;
	// Emprise du territoire déplacé, en coordonnées projetées (EPSG:3857) : [xmin, ymin, xmax, ymax]
	bbox: [number, number, number, number];
	// Emprise du territoire à sa position réelle, de mêmes proportions : une image de cette
	// emprise se pose telle quelle sur le cartouche
	source_bbox: [number, number, number, number];
};

export type NationalMapParent = {
	land_type: string;
	land_id: string;
	name: string;
	ancestors: { land_type: string; land_id: string; name: string }[];
};

export type NationalMapBaseMap = {
	scale: string;
	geojson: { type: "FeatureCollection"; features: NationalMapFeature[] };
	insets: NationalMapInset[];
	// Polyligne séparant les territoires déplacés de l'Hexagone, en coordonnées projetées
	separation: [number, number][];
	// Limite du territoire parent, en lignes de coordonnées projetées, quand les entités du fond
	// peuvent déborder de lui (département à la maille EPCI) ; null pour les autres fonds
	parent_boundary: [number, number][][] | null;
	no_conso_data: string[];
	parent: NationalMapParent | null;
};

export type NationalMapBivariateValue = {
	class: number;
	conso_rate: number | null;
	indic_rate: number | null;
} | null;

export type NationalMapLandIndicators = {
	surface_ha: number;
	conso_ha: number | null;
	conso_pct_surface: number | null;
	conso_habitat_ha: number | null;
	conso_activite_ha: number | null;
	conso_mixte_ha: number | null;
	conso_route_ha: number | null;
	conso_ferroviaire_ha: number | null;
	conso_inconnu_ha: number | null;
	conso_evolution_between_periods: number | null;
	bivariate_activite_emplois: NationalMapBivariateValue;
	bivariate_habitat_menages: NationalMapBivariateValue;
	bivariate_habitat_population: NationalMapBivariateValue;
};

export type NationalMapBivariateMeta = {
	palette: string[];
	conso_thresholds: [number, number] | null;
	indic_thresholds: [number, number] | null;
	conso_label: string;
	indicator_label: string;
	indicator_unit: string;
};

export type NationalMapIndicators = {
	scale: string;
	start_year: number;
	end_year: number;
	years: { min: number; max: number };
	fixed_periods: { p1: [number, number]; p2: [number, number]; total: [number, number] };
	lands: Record<string, NationalMapLandIndicators>;
	bivariate: Record<string, NationalMapBivariateMeta>;
};

export type NationalMapQuery = { scale: string; parent_type?: string; parent_id?: string };

// Artificialisation (OCS GE) d'un territoire : stock à son dernier millésime et flux entre ses deux
// derniers millésimes. Tout est à null (et les listes d'années vides) sans couverture OCS GE complète.
export type NationalMapArtifLand = {
	surface_ha: number;
	artif_ha: number | null;
	artif_pct: number | null;
	// Année du dernier millésime ; plusieurs pour un territoire à cheval sur des départements
	artif_years: number[];
	// Index de ce millésime (« millésime n°2 ») ; absent d'une réponse d'avant la version 2 du format
	artif_index?: number | null;
	artif_net_ha: number | null;
	artif_net_pct_surface: number | null;
	artif_net_annual_ha: number | null;
	artif_net_annual_pct_surface: number | null;
	artif_gross_ha: number | null;
	desartif_gross_ha: number | null;
	artif_net_years_old: number[];
	artif_net_years_new: number[];
	// Index des deux millésimes du flux
	artif_net_index_old?: number | null;
	artif_net_index_new?: number | null;
};

export type NationalMapArtifIndicators = {
	scale: string;
	lands: Record<string, NationalMapArtifLand>;
	// Total national, pour une demande sans parent : il compte ce que l'OCS GE couvre d'un
	// territoire laissé sans valeur. Absent d'une réponse d'avant la version 3 du format.
	nation?: NationalMapArtifLand | null;
};

// Millésimes OCS GE communs à plusieurs communes : ceux du stock ou ceux du flux, selon la clé demandée
export type NationalMapYearSet = Partial<
	Pick<NationalMapArtifLand, "artif_years" | "artif_index" | "artif_net_years_old" | "artif_net_years_new" | "artif_net_index_old" | "artif_net_index_new">
>;

// `amount` : clé des hectares dont `key` est la version relative, pour les donner au survol.
// `start_year` et `end_year` ne sont envoyés que pour une clé qui dépend de la période choisie.
export type NationalMapValuesQuery = { scale: string; key: string; amount?: string; start_year?: number; end_year?: number };

type NationalMapValuesHeader = {
	scale: string;
	key: string;
	amount: string | null;
	// null pour une clé qui ne dépend pas de la période choisie
	start_year: number | null;
	end_year: number | null;
	// Identifiants des territoires, triés : toutes les colonnes sont alignées dessus
	ids: string[];
	// Code INSEE de la région de chaque territoire
	regions: (string | null)[];
	// Territoires dont la source manque (identifiant, nom) : les 50 premiers, et leur nombre total
	no_data: [string, string][];
	no_data_count: number;
};

// Valeurs d'un indicateur pour tous les territoires d'une maille, en colonnes : la réponse
// « indicateurs » pèserait 2,5 Mo compressés pour les 34 875 communes du pays.
export type NationalMapValueColumns = NationalMapValuesHeader & {
	values: (number | null)[];
	// Hectares correspondants, si `amount` est demandé
	amounts?: (number | null)[];
	// Artificialisation : jeux de millésimes, et rang de celui de chaque territoire
	year_sets?: NationalMapYearSet[];
	year_set_index?: number[];
};

// Carte bivariée : la classe (0 à 8) et les deux taux de chaque territoire, et la description
// de la carte telle que la donne la réponse « indicateurs »
export type NationalMapBivariateColumns = NationalMapValuesHeader & {
	classes: (number | null)[];
	conso_rates: (number | null)[];
	indic_rates: (number | null)[];
	bivariate: NationalMapBivariateMeta;
};

export type NationalMapValues = NationalMapValueColumns | NationalMapBivariateColumns;

export type CurrentUserResponse = {
	is_authenticated: boolean;
	id?: number;
	email?: string;
	first_name?: string;
	last_name?: string;
	organism?: string | null;
	function?: string | null;
	groups: string[];
};

export const djangoApi = createApi({
	reducerPath: "djangoApi",
	baseQuery: fetchBaseQuery({ credentials: "same-origin" }),
	keepUnusedDataFor: 600,
	endpoints: (builder) => ({
		getLandConsoStats: builder.query({
			query: ({ land_type, land_id, from_year, to_year }) => {
				return `/api/landconsostats/?${new URLSearchParams({
					land_type,
					land_id,
					from_year: from_year.toString(),
					to_year: to_year.toString()
				})}`
			},
		}),
		getLandPopStats: builder.query({
			query: ({ land_type, land_id, from_year, to_year }) => {
				return `/api/landpopstats/?${new URLSearchParams({
					land_type,
					land_id,
					from_year: from_year.toString(),
					to_year: to_year.toString()
				})}`
			},
		}),
		getLandPopDensity: builder.query({
			query: ({ land_type, land_id, year }) => {
				return `/api/landpopulationdensity/?${new URLSearchParams({
					land_type,
					land_id,
					year: year.toString()
				})}`
			},
		}),
		getSocioEconomicStats: builder.query({
			query: ({ land_type, land_id, from_year, to_year }) => {
				return `/api/landsocioeconomicstats/?${new URLSearchParams({
					land_type,
					land_id,
					from_year: from_year.toString(),
					to_year: to_year.toString()
				})}`
			},
		}),
		getNationalMapBaseMap: builder.query<NationalMapBaseMap, NationalMapQuery>({
			// `v` ne sert qu'à invalider le cache navigateur quand le format change
			// (même valeur que FORMAT_VERSION dans public_data/domain/national_map.py).
			// `parent_type` et `parent_id` limitent le fond aux territoires d'un parent.
			query: ({ scale, parent_type, parent_id }) =>
				`/public/national-map/base-map?${new URLSearchParams({
					scale,
					v: String(NATIONAL_MAP_FORMAT_VERSION),
					...(parent_type && parent_id ? { parent_type, parent_id } : {}),
				})}`,
		}),
		getNationalMapIndicators: builder.query<NationalMapIndicators, NationalMapQuery & { start_year: number; end_year: number }>({
			query: ({ scale, start_year, end_year, parent_type, parent_id }) =>
				`/public/national-map/indicators?${new URLSearchParams({
					scale,
					start_year: String(start_year),
					end_year: String(end_year),
					...(parent_type && parent_id ? { parent_type, parent_id } : {}),
				})}`,
		}),
		getNationalMapArtifIndicators: builder.query<NationalMapArtifIndicators, NationalMapQuery>({
			query: ({ scale, parent_type, parent_id }) =>
				`/public/national-map/artif-indicators?${new URLSearchParams({
					scale,
					...(parent_type && parent_id ? { parent_type, parent_id } : {}),
				})}`,
		}),
		getNationalMapValues: builder.query<NationalMapValues, NationalMapValuesQuery>({
			query: ({ scale, key, amount, start_year, end_year }) =>
				`/public/national-map/values?${new URLSearchParams({
					scale,
					key,
					...(amount ? { amount } : {}),
					...(start_year && end_year ? { start_year: String(start_year), end_year: String(end_year) } : {}),
				})}`,
			// Une réponse analysée occupe environ 2 Mo de mémoire (mesuré) et il y en a une par carte
			// et par période : elle n'est gardée qu'une minute après usage. Le cache HTTP du
			// navigateur la ressert ensuite sans appel au serveur, tant qu'elle y est fraîche.
			keepUnusedDataFor: 60,
		}),
		getChartConfig: builder.query({
			query: ({ id, land_type, land_id, ...params }) => {
				const queryParams = new URLSearchParams(params)
				return `/api/chart/${id}/${land_type}/${land_id}?${queryParams}`
			},
			transformResponse: (response: any) => {
				// les options highchart de responsive ne fonctionne pas 
				// avec highchart react
				delete response.responsive
				return response
			}
		}),
		getLandArtifStockIndex: builder.query({
			query: ({ land_type, land_id, millesime_index }) => {
				return `/api/landartifstockindex/?${new URLSearchParams({
					land_type,
					land_id,
					millesime_index
				})}`
			},
		}),
		getLandArtifFluxIndex: builder.query({
			query: ({ land_type, land_id, millesime_old_index, millesime_new_index }) => {
				return `/api/landartiffluxindex/?${new URLSearchParams({
					land_type,
					land_id,
					millesime_old_index: String(millesime_old_index),
					millesime_new_index: String(millesime_new_index),
				})}`
			},
		}),
		getLandImperStockIndex: builder.query({
			query: ({ land_type, land_id, millesime_index }) => {
				return `/api/landimperstockindex/?${new URLSearchParams({
					land_type,
					land_id,
					millesime_index
				})}`
			},
		}),
		getLandImperFluxIndex: builder.query({
			query: ({ land_type, land_id, millesime_old_index, millesime_new_index }) => {
				return `/api/landimperfluxindex/?${new URLSearchParams({
					land_type,
					land_id,
					millesime_old_index: String(millesime_old_index),
					millesime_new_index: String(millesime_new_index),
				})}`
			},
		}),
		getArtifZonageIndex: builder.query({
			query: ({ land_type, land_id, millesime_index }) => {
				return `/api/artifzonageindex/?${new URLSearchParams({
					land_type,
					land_id,
					millesime_index
				})}`
			},
		}),
		getImperZonageIndex: builder.query({
			query: ({ land_type, land_id, millesime_index }) => {
				return `/api/imperzonageindex/?${new URLSearchParams({
					land_type,
					land_id,
					millesime_index
				})}`
			},
		}),
		getLandFrichesStatut: builder.query({
			query: ({ land_type, land_id }) => {
				return `/api/landfrichestatut/?${new URLSearchParams({
					land_type,
					land_id
				})}`
			},
		}),
		getLandFriches: builder.query({
			query: ({ land_type, land_id }) => {
				return `/api/landfriche/?${new URLSearchParams({
					land_type,
					land_id
				})}`
			},
		}),
		getSimilarTerritories: builder.query({
			query: ({ land_type, land_id }) => {
				return `/api/nearestterritories/?${new URLSearchParams({
					land_type,
					land_id
				})}`
			},
		}),
		getEnvironment: builder.query({
			query: () => "/env",
		}),
		getCarroyageBounds: builder.query({
			query: ({ land_type, land_id, start_year, end_year }: { land_type: string; land_id: string; start_year: number; end_year: number }) => {
				return `/api/landcarroyagebounds/?${new URLSearchParams({
					land_type,
					land_id,
					start_year: start_year.toString(),
					end_year: end_year.toString(),
				})}`
			},
		}),
		getCarroyageDestinationConfig: builder.query({
			query: () => "/carroyage-destination-config",
		}),
		getDepartementList: builder.query({
			query: () => "/api/lands/?land_type=departement",
		}),
		getLand: builder.query({
			query: ({ land_type, land_id }) => `/api/lands/${land_type}/${land_id}`,
		}),
		getLandGeom: builder.query({
			query: ({ land_type, land_id }) => `/api/landsgeom/${land_type}/${land_id}`,
		}),
		getLandFullGeom: builder.query({
			query: ({ land_type, land_id }) => `/api/landsfullgeom/${land_type}/${land_id}`,
		}),
		getLandChildrenGeom: builder.query({
			query: ({ land_type, land_id, child_land_type }) => `/api/landchildrengeom/${land_type}/${land_id}/${child_land_type}`,
		}),
		searchTerritory: builder.query({
			query: (needle) => {
				const csrfToken = getCsrfToken();
				return {
					url: "/public/search-land",
					method: "POST",
					body: { needle },
					headers: csrfToken ? { "X-CSRFToken": csrfToken } : {},
				};
			},
		}),
		getLogementVacantAutorisationStats: builder.query({
			query: ({ land_type, land_id, end_date }) => {
				const queryParams = new URLSearchParams({
					end_date: end_date.toString()
				})
				return `/api/logementvacantautorisationstats/${land_type}/${land_id}?${queryParams}`
			},
		}),
		getUserLandPreference: builder.query<
			UserLandPreferenceResultType,
			{ land_type: string; land_id: string }
		>({
			query: ({ land_type, land_id }) => `/api/preference/${land_type}/${land_id}/`,
			providesTags: (result, error, { land_type, land_id }) => [{ type: 'Preference', id: `${land_type}_${land_id}` }],
		}),
		updatePreferenceTarget2031: builder.mutation<
			{ success: boolean; target_2031: number },
			{ land_type: string; land_id: string; target_2031: number }
		>({
			query: ({ land_type, land_id, target_2031 }) => {
				const csrfToken = getCsrfToken();
				return {
					url: `/api/preference/${land_type}/${land_id}/target-2031/`,
					method: 'POST',
					body: { target_2031 },
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
			invalidatesTags: (result, error, { land_type, land_id }) => [{ type: 'Preference', id: `${land_type}_${land_id}` }],
		}),
		updatePreferenceComparisonLands: builder.mutation<
			{ success: boolean; comparison_lands: Array<{ land_type: string; land_id: string; name: string }> },
			{ land_type: string; land_id: string; comparison_lands: Array<{ land_type: string; land_id: string; name: string }> }
		>({
			query: ({ land_type, land_id, comparison_lands }) => {
				const csrfToken = getCsrfToken();
				return {
					url: `/api/preference/${land_type}/${land_id}/comparison-lands/`,
					method: 'POST',
					body: { comparison_lands },
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
			invalidatesTags: (result, error, { land_type, land_id }) => [{ type: 'Preference', id: `${land_type}_${land_id}` }],
		}),
		toggleFavorite: builder.mutation<
			{ success: boolean; is_favorited: boolean },
			{ land_type: string; land_id: string }
		>({
			query: ({ land_type, land_id }) => {
				const csrfToken = getCsrfToken();
				return {
					url: `/api/preference/${land_type}/${land_id}/toggle-favorite/`,
					method: 'POST',
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
			invalidatesTags: (result, error, { land_type, land_id }) => [{ type: 'Preference', id: `${land_type}_${land_id}` }],
		}),
		startExportPdf: builder.mutation<{ jobId: string }, { draftId: string }>({
			query: ({ draftId }) => {
				const csrfToken = getCsrfToken();
				return {
					url: '/diagnostic/export/start/',
					method: 'POST',
					body: { draft_id: draftId },
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
		}),
		getExportStatus: builder.query<{ status: 'pending' | 'completed' | 'failed'; error?: string }, string>({
			query: (jobId) => `/diagnostic/export/status/${jobId}/`,
		}),
		getReportDrafts: builder.query<ReportDraftListItem[], { landType: string; landId: string; reportType?: string }>({
			query: ({ landType, landId, reportType }) => {
				const params = new URLSearchParams({ land_type: landType, land_id: landId });
				if (reportType) params.append('report_type', reportType);
				return `/api/report-drafts/?${params}`;
			},
			providesTags: (result) =>
				result
					? [...result.map(({ id }) => ({ type: 'ReportDraft' as const, id })), { type: 'ReportDraft', id: 'LIST' }]
					: [{ type: 'ReportDraft', id: 'LIST' }],
		}),
		getReportDraft: builder.query<ReportDraft, string>({
			query: (id) => `/api/report-drafts/${id}/`,
			providesTags: (result, error, id) => [{ type: 'ReportDraft', id }],
		}),
		getReportTypes: builder.query<ReportTypeOption[], void>({
			query: () => '/api/report-drafts/report_types/',
		}),
		createReportDraft: builder.mutation<ReportDraft, CreateReportDraftPayload>({
			query: (body) => {
				const csrfToken = getCsrfToken();
				return {
					url: '/api/report-drafts/',
					method: 'POST',
					body,
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
			// La création d'un rapport ajoute le territoire aux favoris côté serveur :
			// on invalide aussi ses préférences pour mettre à jour l'étoile de la barre du haut.
			invalidatesTags: (result, error, { land_type, land_id }) => [
				{ type: 'ReportDraft', id: 'LIST' },
				{ type: 'Preference', id: `${land_type}_${land_id}` },
			],
		}),
		updateReportDraft: builder.mutation<ReportDraft, UpdateReportDraftPayload>({
			query: ({ id, ...body }) => {
				const csrfToken = getCsrfToken();
				return {
					url: `/api/report-drafts/${id}/`,
					method: 'PATCH',
					body,
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
			invalidatesTags: (result, error, { id }) => [{ type: 'ReportDraft', id }, { type: 'ReportDraft', id: 'LIST' }],
		}),
		deleteReportDraft: builder.mutation<void, string>({
			query: (id) => {
				const csrfToken = getCsrfToken();
				return {
					url: `/api/report-drafts/${id}/`,
					method: 'DELETE',
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
			invalidatesTags: [{ type: 'ReportDraft', id: 'LIST' }],
		}),
		getCurrentUser: builder.query<CurrentUserResponse, void>({
			query: () => '/api/me/',
		}),
		getAntispamToken: builder.query<{ token: string }, void>({
			query: () => '/api/token/',
		}),
		submitFeedback: builder.mutation<void, {
			rating: number;
			comment: string;
			page_url: string;
			land_type: string;
			land_id: string;
			land_name: string;
			page_name: string;
			crisp_session_id?: string;
			_token: string;
		}>({
			query: (body) => {
				const csrfToken = getCsrfToken();
				return {
					url: '/api/feedback/',
					method: 'POST',
					body,
					headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
				};
			},
		}),
	}),
	tagTypes: ['ReportDraft', 'Preference'],
});

export const authErrorMiddleware: Middleware = () => (next) => (action) => {
	if (isRejectedWithValue(action)) {
		const payload = action.payload as { status?: number };
		if (payload?.status === 401) {
			showAuthRequiredToast("Votre session a expiré. Veuillez vous reconnecter.");
		}
	}
	return next(action);
};

const useGetLandQuery: UseLandDetailType = djangoApi.useGetLandQuery;
const useGetArtifZonageIndexQuery: ArtifZonageIndexType = djangoApi.useGetArtifZonageIndexQuery;
const useGetImperZonageIndexQuery = djangoApi.useGetImperZonageIndexQuery;
const useGetUserLandPreferenceQuery = djangoApi.useGetUserLandPreferenceQuery;
const useUpdatePreferenceTarget2031Mutation = djangoApi.useUpdatePreferenceTarget2031Mutation;
const useUpdatePreferenceComparisonLandsMutation = djangoApi.useUpdatePreferenceComparisonLandsMutation;
const useGetLandFrichesStatutQuery: UseLandFrichesStatutType = djangoApi.useGetLandFrichesStatutQuery;
const useGetLandFrichesQuery: UseLandFrichesType = djangoApi.useGetLandFrichesQuery;
const useGetEnvironmentQuery: UseEnvTypes = djangoApi.useGetEnvironmentQuery;
const useGetLandGeomQuery = djangoApi.useGetLandGeomQuery;
const useToggleFavoriteMutation = djangoApi.useToggleFavoriteMutation;
const useStartExportPdfMutation = djangoApi.useStartExportPdfMutation;
const useLazyGetExportStatusQuery = djangoApi.useLazyGetExportStatusQuery;

const useSubmitFeedbackMutation = djangoApi.useSubmitFeedbackMutation;
const useGetAntispamTokenQuery = djangoApi.useGetAntispamTokenQuery;

const {
	useGetDepartementListQuery,
	useSearchTerritoryQuery,
	useGetChartConfigQuery,
	useGetNationalMapBaseMapQuery,
	useGetNationalMapIndicatorsQuery,
	useGetNationalMapArtifIndicatorsQuery,
	useGetNationalMapValuesQuery,
	useGetLandArtifStockIndexQuery,
	useGetLandArtifFluxIndexQuery,
	useGetLandImperStockIndexQuery,
	useGetLandImperFluxIndexQuery,
	useGetLandConsoStatsQuery,
	useGetLandPopStatsQuery,
	useGetLandPopDensityQuery,
	useGetSocioEconomicStatsQuery,
	useGetSimilarTerritoriesQuery,
	useGetLogementVacantAutorisationStatsQuery,
	useGetCarroyageBoundsQuery,
	useGetCarroyageDestinationConfigQuery,
	useGetLandChildrenGeomQuery,
	useGetReportDraftsQuery,
	useGetReportDraftQuery,
	useGetReportTypesQuery,
	useCreateReportDraftMutation,
	useUpdateReportDraftMutation,
	useDeleteReportDraftMutation,
	useGetCurrentUserQuery,
} = djangoApi;

export {
	useGetDepartementListQuery,
	useGetEnvironmentQuery,
	useSearchTerritoryQuery,
	useGetChartConfigQuery,
	useGetNationalMapBaseMapQuery,
	useGetNationalMapIndicatorsQuery,
	useGetNationalMapArtifIndicatorsQuery,
	useGetNationalMapValuesQuery,
	useGetLandQuery,
	useGetArtifZonageIndexQuery,
	useGetImperZonageIndexQuery,
	useGetLandArtifStockIndexQuery,
	useGetLandArtifFluxIndexQuery,
	useGetLandImperStockIndexQuery,
	useGetLandImperFluxIndexQuery,
	useGetLandConsoStatsQuery,
	useGetLandPopStatsQuery,
	useGetLandPopDensityQuery,
	useGetSocioEconomicStatsQuery,
	useGetSimilarTerritoriesQuery,
	useGetUserLandPreferenceQuery,
	useUpdatePreferenceTarget2031Mutation,
	useUpdatePreferenceComparisonLandsMutation,
	useToggleFavoriteMutation,
	useGetLandFrichesStatutQuery,
	useGetLandFrichesQuery,
	useGetLandGeomQuery,
	useGetLandChildrenGeomQuery,
	useGetLogementVacantAutorisationStatsQuery,
	useGetCarroyageBoundsQuery,
	useGetCarroyageDestinationConfigQuery,
	useStartExportPdfMutation,
	useLazyGetExportStatusQuery,
	useGetReportDraftsQuery,
	useGetReportDraftQuery,
	useGetReportTypesQuery,
	useCreateReportDraftMutation,
	useUpdateReportDraftMutation,
	useDeleteReportDraftMutation,
	useGetCurrentUserQuery,
	useSubmitFeedbackMutation,
	useGetAntispamTokenQuery,
};
