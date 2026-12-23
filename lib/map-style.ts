import type { Map as MapLibreMap } from "maplibre-gl";

/**
 * Recolors the OpenFreeMap "liberty" style so the map sits quietly on the
 * cream page: soft land and water, pale roads, and only the labels that help
 * someone find the church (place names and main road names).
 *
 * It works by layer *kind* (fill, line, symbol and the data layer it draws)
 * instead of a fixed list of layer ids, so a small change in the style does
 * not break it.
 */

const palette = {
  land: "#EFE9DD",
  residential: "#EAE3D5",
  green: "#DDE0CB",
  otherLanduse: "#E7E2D2",
  water: "#C8D7D5",
  building: "#E3DBCC",
  buildingOutline: "#D8CFBE",
  road: "#FFFCF6",
  roadCasing: "#DDD3C2",
  path: "#F4EEE3",
  rail: "#D2C9BA",
  boundary: "#C9BFAE",
  placeText: "#4D4D4D",
  roadText: "#8A8173",
  halo: "#F5F0E6",
};

// Labels we keep. Everything else in a symbol layer (shops, bus stops, road
// shields, one-way arrows, country names) is hidden.
const KEEP_LABELS = new Set([
  "label_other",
  "label_village",
  "label_town",
  "label_city",
  "label_city_capital",
  "highway-name-major",
  "water_name_point_label",
]);

export function softenMap(map: MapLibreMap) {
  const layers = map.getStyle()?.layers ?? [];

  type PaintProperty = Parameters<MapLibreMap["setPaintProperty"]>[1];

  const paint = (id: string, property: PaintProperty, value: string | number) => {
    try {
      map.setPaintProperty(id, property, value);
    } catch {
      // A layer without that property: nothing to change.
    }
  };
  const hide = (id: string) => map.setLayoutProperty(id, "visibility", "none");

  for (const layer of layers) {
    const { id, type } = layer;
    const sourceLayer = "source-layer" in layer ? layer["source-layer"] : undefined;

    if (type === "background") {
      paint(id, "background-color", palette.land);
      continue;
    }

    // Shaded relief, 3D buildings and patterned fills add noise at this scale.
    if (type === "raster" || type === "fill-extrusion" || type === "hillshade") {
      hide(id);
      continue;
    }

    if (type === "fill") {
      if ("paint" in layer && layer.paint && "fill-pattern" in layer.paint) {
        hide(id);
        continue;
      }
      const color =
        sourceLayer === "water"
          ? palette.water
          : sourceLayer === "park" || /wood|grass/.test(id)
            ? palette.green
            : sourceLayer === "building"
              ? palette.building
              : id === "landuse_residential"
                ? palette.residential
                : sourceLayer === "landuse" || sourceLayer === "aeroway"
                  ? palette.otherLanduse
                  : palette.land;
      paint(id, "fill-color", color);
      paint(id, "fill-opacity", 1);
      paint(id, "fill-outline-color", sourceLayer === "building" ? palette.buildingOutline : color);
      continue;
    }

    if (type === "line") {
      if (sourceLayer === "waterway") {
        paint(id, "line-color", palette.water);
      } else if (sourceLayer === "transportation") {
        const color = /rail/.test(id)
          ? palette.rail
          : /casing/.test(id)
            ? palette.roadCasing
            : /path|pedestrian/.test(id)
              ? palette.path
              : palette.road;
        paint(id, "line-color", color);
      } else if (sourceLayer === "boundary") {
        paint(id, "line-color", palette.boundary);
      } else if (sourceLayer === "park") {
        hide(id);
      } else {
        paint(id, "line-color", palette.roadCasing);
      }
      continue;
    }

    if (type === "symbol") {
      if (!KEEP_LABELS.has(id)) {
        hide(id);
        continue;
      }
      const isRoad = id.startsWith("highway");
      paint(id, "text-color", isRoad ? palette.roadText : palette.placeText);
      paint(id, "text-halo-color", isRoad ? palette.road : palette.halo);
      paint(id, "text-halo-width", 1.4);
    }
  }
}
