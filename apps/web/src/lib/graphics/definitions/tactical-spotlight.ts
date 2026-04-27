import type { ParamDefinition } from "@/lib/params";
import type { GraphicDefinition } from "../types";

interface TacticalSpotlightParams {
	color: string;
	fillOpacity: number;
	strokeOpacity: number;
}

const TACTICAL_SPOTLIGHT_PARAMS: ParamDefinition<
	keyof TacticalSpotlightParams & string
>[] = [
	{ key: "color", label: "Color", type: "color", default: "#ffffff" },
	{
		key: "fillOpacity",
		label: "Glow",
		type: "number",
		default: 0.28,
		min: 0,
		max: 1,
		step: 0.01,
		unit: "percent",
	},
	{
		key: "strokeOpacity",
		label: "Rim",
		type: "number",
		default: 0.55,
		min: 0,
		max: 1,
		step: 0.01,
		unit: "percent",
	},
];

export const tacticalSpotlightGraphicDefinition: GraphicDefinition = {
	id: "tactical-spotlight",
	name: "Spotlight",
	keywords: ["sports", "tactical", "spotlight", "player", "highlight"],
	params: TACTICAL_SPOTLIGHT_PARAMS,
	render({ ctx, params, width, height }) {
		const color = String(params.color ?? "#ffffff");
		const fillOpacity = Math.max(
			0,
			Math.min(1, Number(params.fillOpacity ?? 0.28)),
		);
		const strokeOpacity = Math.max(
			0,
			Math.min(1, Number(params.strokeOpacity ?? 0.55)),
		);
		const centerX = width / 2;
		const beamWidth = width;
		const beamLeft = centerX - beamWidth / 2;
		const capHeight = Math.max(16, Math.min(34, width * 0.14));
		const capVisualHeight = capHeight * 0.72;
		const capY = height - capVisualHeight;
		const beamBottom = capY + capVisualHeight * 0.32;
		const beamHeight = Math.max(24, beamBottom);
		const rimWidth = Math.max(1.5, width * 0.012);

		ctx.clearRect(0, 0, width, height);
		ctx.save();
		const bodyGradient = ctx.createLinearGradient(
			centerX,
			0,
			centerX,
			beamHeight,
		);
		bodyGradient.addColorStop(
			0,
			colorWithAlpha({ color, alpha: fillOpacity * 1.4 }),
		);
		bodyGradient.addColorStop(
			0.55,
			colorWithAlpha({ color, alpha: fillOpacity * 0.72 }),
		);
		bodyGradient.addColorStop(
			0.82,
			colorWithAlpha({ color, alpha: fillOpacity * 0.58 }),
		);
		bodyGradient.addColorStop(1, colorWithAlpha({ color, alpha: 0.24 }));
		ctx.fillStyle = bodyGradient;
		ctx.fillRect(beamLeft, 0, beamWidth, beamHeight);

		const connectorGradient = ctx.createLinearGradient(
			centerX,
			capY - capVisualHeight * 0.08,
			centerX,
			capY + capVisualHeight * 0.26,
		);
		connectorGradient.addColorStop(
			0,
			colorWithAlpha({ color, alpha: fillOpacity * 0.56 }),
		);
		connectorGradient.addColorStop(
			0.56,
			colorWithAlpha({ color, alpha: fillOpacity * 0.36 }),
		);
		connectorGradient.addColorStop(1, colorWithAlpha({ color, alpha: 0 }));
		ctx.fillStyle = connectorGradient;
		ctx.fillRect(
			beamLeft,
			capY - capVisualHeight * 0.08,
			beamWidth,
			capVisualHeight * 0.34,
		);

		ctx.save();
		ctx.beginPath();
		ctx.ellipse(
			centerX,
			capY + capVisualHeight / 2,
			width * 0.5,
			capVisualHeight / 2,
			0,
			0,
			Math.PI * 2,
		);
		ctx.clip();
		const topCapGradient = ctx.createLinearGradient(
			centerX,
			capY,
			centerX,
			capY + capVisualHeight * 0.52,
		);
		topCapGradient.addColorStop(
			0,
			colorWithAlpha({ color, alpha: fillOpacity * 1.05 }),
		);
		topCapGradient.addColorStop(
			0.7,
			colorWithAlpha({ color, alpha: fillOpacity * 0.72 }),
		);
		topCapGradient.addColorStop(1, colorWithAlpha({ color, alpha: 0 }));
		ctx.fillStyle = topCapGradient;
		ctx.fillRect(centerX - width * 0.5, capY, width, capVisualHeight * 0.52);
		ctx.restore();

		const bottomGlow = ctx.createRadialGradient(
			centerX,
			capY + capVisualHeight * 0.5,
			Math.max(4, capVisualHeight * 0.12),
			centerX,
			capY + capVisualHeight * 0.5,
			width * 0.5,
		);
		bottomGlow.addColorStop(
			0,
			colorWithAlpha({ color, alpha: fillOpacity * 1.2 }),
		);
		bottomGlow.addColorStop(
			0.58,
			colorWithAlpha({ color, alpha: fillOpacity * 0.45 }),
		);
		bottomGlow.addColorStop(1, colorWithAlpha({ color, alpha: 0 }));
		ctx.fillStyle = bottomGlow;
		ctx.beginPath();
		ctx.ellipse(
			centerX,
			capY + capVisualHeight / 2,
			width * 0.5,
			capVisualHeight / 2,
			0,
			0,
			Math.PI * 2,
		);
		ctx.fill();

		ctx.strokeStyle = colorWithAlpha({ color, alpha: strokeOpacity * 0.36 });
		ctx.lineWidth = rimWidth;
		ctx.beginPath();
		ctx.ellipse(
			centerX,
			capY + capVisualHeight / 2,
			width * 0.48,
			capVisualHeight * 0.42,
			0,
			0,
			Math.PI * 2,
		);
		ctx.stroke();
		ctx.restore();
	},
};

function colorWithAlpha({
	color,
	alpha,
}: {
	color: string;
	alpha: number;
}): string {
	if (color.startsWith("#") && (color.length === 7 || color.length === 4)) {
		const hex =
			color.length === 4
				? color
						.slice(1)
						.split("")
						.map((value) => `${value}${value}`)
						.join("")
				: color.slice(1);
		const r = Number.parseInt(hex.slice(0, 2), 16);
		const g = Number.parseInt(hex.slice(2, 4), 16);
		const b = Number.parseInt(hex.slice(4, 6), 16);
		return `rgba(${r}, ${g}, ${b}, ${alpha})`;
	}
	return color;
}
