import type { ParamDefinition } from "@/lib/params";
import type { GraphicDefinition } from "../types";

interface TacticalFreehandParams {
	color: string;
	strokeWidth: number;
	points: string;
}

const TACTICAL_FREEHAND_PARAMS: ParamDefinition<
	keyof TacticalFreehandParams & string
>[] = [
	{ key: "color", label: "Color", type: "color", default: "#48a8ff" },
	{
		key: "strokeWidth",
		label: "Width",
		type: "number",
		default: 6,
		min: 1,
		max: 32,
		step: 1,
		shortLabel: "W",
	},
	{
		key: "points",
		label: "Points",
		type: "select",
		default: "10,50 90,50",
		options: [{ value: "10,50 90,50", label: "Default" }],
	},
];

function parsePoints(raw: unknown): Array<{ x: number; y: number }> {
	if (typeof raw !== "string") return [];
	return raw
		.split(" ")
		.map((token) => {
			const [x, y] = token.split(",").map(Number);
			return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
		})
		.filter((point): point is { x: number; y: number } => point !== null);
}

export const tacticalFreehandGraphicDefinition: GraphicDefinition = {
	id: "tactical-freehand",
	name: "Freehand",
	keywords: ["sports", "tactical", "freehand", "draw", "pen"],
	params: TACTICAL_FREEHAND_PARAMS,
	render({ ctx, params, width, height }) {
		const points = parsePoints(params.points);
		if (points.length === 0) return;

		const color = String(params.color ?? "#48a8ff");
		const strokeWidth = Math.max(1, Number(params.strokeWidth ?? 6));

		ctx.clearRect(0, 0, width, height);
		ctx.save();
		ctx.lineCap = "round";
		ctx.lineJoin = "round";

		const drawPath = () => {
			ctx.beginPath();
			ctx.moveTo((points[0].x / 100) * width, (points[0].y / 100) * height);
			for (const point of points.slice(1)) {
				ctx.lineTo((point.x / 100) * width, (point.y / 100) * height);
			}
			ctx.stroke();
		};

		ctx.strokeStyle = "rgba(0,0,0,0.35)";
		ctx.lineWidth = strokeWidth + 5;
		drawPath();
		ctx.strokeStyle = color;
		ctx.lineWidth = strokeWidth;
		drawPath();
		ctx.restore();
	},
};
