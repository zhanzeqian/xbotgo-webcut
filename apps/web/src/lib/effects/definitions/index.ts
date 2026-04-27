import { effectsRegistry } from "../registry";
import { blurEffectDefinition } from "./blur";
import { tacticalMagnifierEffectDefinition } from "./tactical-magnifier";
import { tacticalZoomEffectDefinition } from "./tactical-zoom";

const defaultEffects = [
	blurEffectDefinition,
	tacticalZoomEffectDefinition,
	tacticalMagnifierEffectDefinition,
];

export function registerDefaultEffects(): void {
	for (const definition of defaultEffects) {
		if (effectsRegistry.has(definition.type)) {
			continue;
		}
		effectsRegistry.register(definition.type, definition);
	}
}

export {
	TACTICAL_MAGNIFIER_EFFECT,
	tacticalMagnifierEffectDefinition,
} from "./tactical-magnifier";
export {
	TACTICAL_ZOOM_EFFECT,
	tacticalZoomEffectDefinition,
} from "./tactical-zoom";
