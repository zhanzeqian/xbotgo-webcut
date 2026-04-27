import type { ParamDefinition } from "@/lib/params";
import type { GraphicDefinition } from "../types";

interface TacticalArrowParams {
	color: string;
	strokeWidth: number;
	headSize: number;
}

const TACTICAL_ARROW_PARAMS: ParamDefinition<
	keyof TacticalArrowParams & string
>[] = [
	{
		key: "color",
		label: "Color",
		type: "color",
		default: "#f8d34a",
	},
	{
		key: "strokeWidth",
		label: "Width",
		type: "number",
		default: 18,
		min: 2,
		max: 60,
		step: 1,
		shortLabel: "W",
	},
	{
		key: "headSize",
		label: "Head",
		type: "number",
		default: 58,
		min: 16,
		max: 120,
		step: 1,
		shortLabel: "H",
	},
];

export const tacticalArrowGraphicDefinition: GraphicDefinition = {
	id: "tactical-arrow",
	name: "Tactical arrow",
	keywords: ["sports", "tactical", "arrow", "run", "pass"],
	params: TACTICAL_ARROW_PARAMS,
	render({ ctx, params, width, height }) {
		const color = String(params.color ?? "#f8d34a");
		const strokeWidth = Math.max(2, Number(params.strokeWidth ?? 18));
		const headSize = Math.max(16, Number(params.headSize ?? 58));
		const startX = width * 0.15;
		const endX = width * 0.78;
		const centerY = height * 0.5;

		ctx.clearRect(0, 0, width, height);
		ctx.save();
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.strokeStyle = "rgba(0,0,0,0.35)";
		ctx.lineWidth = strokeWidth + 10;
		ctx.beginPath();
		ctx.moveTo(startX, centerY);
		ctx.quadraticCurveTo(width * 0.42, height * 0.22, endX, centerY);
		ctx.stroke();

		ctx.strokeStyle = color;
		ctx.lineWidth = strokeWidth;
		ctx.beginPath();
		ctx.moveTo(startX, centerY);
		ctx.quadraticCurveTo(width * 0.42, height * 0.22, endX, centerY);
		ctx.stroke();

		ctx.fillStyle = color;
		ctx.strokeStyle = "rgba(0,0,0,0.35)";
		ctx.lineWidth = 8;
		const headPath = new Path2D();
		headPath.moveTo(endX + headSize, centerY);
		headPath.lineTo(endX - headSize * 0.35, centerY - headSize * 0.55);
		headPath.lineTo(endX - headSize * 0.18, centerY + headSize * 0.55);
		headPath.closePath();
		ctx.stroke(headPath);
		ctx.fill(headPath);
		ctx.restore();
	},
};
