import type { EffectDefinition } from "@/lib/effects/types";

export const TACTICAL_MAGNIFIER_EFFECT = "tactical-magnifier";

export const tacticalMagnifierEffectDefinition: EffectDefinition = {
	type: TACTICAL_MAGNIFIER_EFFECT,
	name: "Tactical magnifier",
	keywords: ["sports", "tactical", "magnifier", "zoom", "circle"],
	params: [
		{
			key: "centerX",
			label: "Center X",
			type: "number",
			default: 50,
			min: 0,
			max: 100,
			step: 1,
			unit: "percent",
		},
		{
			key: "centerY",
			label: "Center Y",
			type: "number",
			default: 50,
			min: 0,
			max: 100,
			step: 1,
			unit: "percent",
		},
		{
			key: "radius",
			label: "Radius",
			type: "number",
			default: 9,
			min: 3,
			max: 35,
			step: 1,
			unit: "percent",
		},
		{
			key: "zoom",
			label: "Zoom",
			type: "number",
			default: 2,
			min: 1.1,
			max: 5,
			step: 0.1,
			shortLabel: "Z",
		},
		{
			key: "borderColor",
			label: "Border",
			type: "color",
			default: "#111111",
			group: "stroke",
		},
	],
	renderer: {
		passes: [],
	},
};
