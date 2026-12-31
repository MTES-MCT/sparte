from public_data.models import LandFricheSurfaceRank

from .BaseFricheChart import BaseFricheChart


class FricheSurfaceChart(BaseFricheChart):
    title = "Friches sans projet par catégorie de taille (en nombre)"
    series_name = "Répartition par catégorie de taille (en nombre)"

    def format_min_max_rank(self, item: LandFricheSurfaceRank) -> str:
        if item.friche_surface_percentile_rank == 1:
            return f"< {item.rank_max_surface:.2f} ha"
        if item.friche_surface_percentile_rank == 4:
            return f"> {item.rank_min_surface:.2f} ha"
        return f"[{item.rank_min_surface:.2f} - {item.rank_max_surface:.2f}] ha"

    @property
    def data(self):
        return LandFricheSurfaceRank.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
        ).order_by("-friche_sans_projet_count")

    @property
    def data_table(self):
        headers = [
            self.series_name,
            "Nombre de friches sans projet",
            "Surface totale des friches sans projet (ha)",
        ]

        return {
            "headers": headers,
            "rows": [
                {
                    "name": self.format_min_max_rank(item),
                    "data": [
                        self.format_min_max_rank(item),
                        item.friche_sans_projet_count,
                        item.friche_sans_projet_surface,
                    ],
                }
                for item in self.data
            ],
        }

    @property
    def series(self):
        return [
            {
                "name": self.series_name,
                "data": [
                    {
                        "name": self.format_min_max_rank(item),
                        "surface": item.friche_sans_projet_surface,
                        "y": item.friche_sans_projet_count,
                        "count": item.friche_sans_projet_count,
                    }
                    for item in self.data
                    if item.friche_sans_projet_count > 0
                ],
            }
        ]
