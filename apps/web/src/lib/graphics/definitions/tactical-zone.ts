import type { ParamDefinition } from "@/lib/params";
import type { GraphicDefinition } from "../types";

interface TacticalZoneParams {
	fill: string;
	stroke: string;
	strokeWidth: number;
	opacity: number;
}

const TACTICAL_ZONE_PARAMS: ParamDefinition<
	keyof TacticalZoneParams & string
>[] = [
	{
		key: "fill",
		label: "Fill",
		type: "color",
		default: "#2dd4bf",
	},
	{
		key: "stroke",
		label: "Outline",
		type: "color",
		default: "#ffffff",
		group: "stroke",
	},
	{
		key: "strokeWidth",
		label: "Width",
		type: "number",
		default: 10,
		min: 0,
		max: 44,
		step: 1,
		shortLabel: "W",
		group: "stroke",
	},
	{
		key: "opacity",
		label: "Opacity",
		type: "number",
		default: 0.32,
		min: 0,
		max: 1,
		step: 0.01,
		unit: "percent",
	},
];

export const tacticalZoneGraphicDefinition: GraphicDefinition = {
	id: "tactical-zone",
	name: "Tactical zone",
	keywords: ["sports", "tactical", "zone", "area", "coverage"],
	params: TACTICAL_ZONE_PARAMS,
	render({ ctx, params, width, height }) {
		const fill = String(params.fill ?? "#2dd4bf");
		const stroke = String(params.stroke ?? "#ffffff");
		const strokeWidth = Math.max(0, Number(params.strokeWidth ?? 10));
		const opacity = Math.max(0, Math.min(1, Number(params.opacity ?? 0.32)));
		const inset = strokeWidth / 2 + 10;
		const drawWidth = Math.max(1, width - inset * 2);
		const drawHeight = Math.max(1, height - inset * 2);
		const radius = Math.min(drawWidth, drawHeight) * 0.12;

		ctx.clearRect(0, 0, width, height);
		const path = new Path2D();
		path.roundRect(inset, inset, drawWidth, drawHeight, radius);

		ctx.save();
		ctx.globalAlpha = opacity;
		ctx.fillStyle = fill;
		ctx.fill(path);
		ctx.restore();

		if (strokeWidth > 0) {
			ctx.save();
			ctx.strokeStyle = "rgba(0,0,0,0.4)";
			ctx.lineWidth = strokeWidth + 8;
			ctx.stroke(path);
			ctx.strokeStyle = stroke;
			ctx.lineWidth = strokeWidth;
			ctx.stroke(path);
			ctx.restore();
		}
	},
};
