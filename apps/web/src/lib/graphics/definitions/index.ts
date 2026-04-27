import { graphicsRegistry } from "../registry";
import { ellipseGraphicDefinition } from "./ellipse";
import { polygonGraphicDefinition } from "./polygon";
import { rectangleGraphicDefinition } from "./rectangle";
import { starGraphicDefinition } from "./star";
import { tacticalArrowGraphicDefinition } from "./tactical-arrow";
import { tacticalFreehandGraphicDefinition } from "./tactical-freehand";
import { tacticalLineArrowGraphicDefinition } from "./tactical-line-arrow";
import { tacticalSpotlightGraphicDefinition } from "./tactical-spotlight";
import { tacticalZoneGraphicDefinition } from "./tactical-zone";

const defaultGraphicDefinitions = [
	rectangleGraphicDefinition,
	ellipseGraphicDefinition,
	polygonGraphicDefinition,
	starGraphicDefinition,
	tacticalArrowGraphicDefinition,
	tacticalLineArrowGraphicDefinition,
	tacticalFreehandGraphicDefinition,
	tacticalSpotlightGraphicDefinition,
	tacticalZoneGraphicDefinition,
];

export function registerDefaultGraphics(): void {
	for (const definition of defaultGraphicDefinitions) {
		if (graphicsRegistry.has(definition.id)) {
			continue;
		}
		graphicsRegistry.register(definition.id, definition);
	}
}

export {
	ellipseGraphicDefinition,
	polygonGraphicDefinition,
	rectangleGraphicDefinition,
	starGraphicDefinition,
	tacticalArrowGraphicDefinition,
	tacticalFreehandGraphicDefinition,
	tacticalLineArrowGraphicDefinition,
	tacticalSpotlightGraphicDefinition,
	tacticalZoneGraphicDefinition,
};
export { STROKE_ALIGN_PARAM } from "./shared";
