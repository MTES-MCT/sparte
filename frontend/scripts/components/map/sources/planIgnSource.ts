import { BaseSource } from "./baseSource";
import { PLAN_IGN_TILES_URL } from "../constants/config";

export class PlanIgnSource extends BaseSource {
    constructor() {
        super({
            id: "plan-ign-source",
            type: "raster",
        });
    }

    getOptions() {
        return {
            type: "raster" as const,
            tiles: [PLAN_IGN_TILES_URL],
            tileSize: 256,
            attribution: '© <a href="https://www.ign.fr/">IGN</a>',
        };
    }
}
