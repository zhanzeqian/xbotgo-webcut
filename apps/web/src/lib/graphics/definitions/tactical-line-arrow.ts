import type { ParamDefinition } from "@/lib/params";
import type { GraphicDefinition } from "../types";

interface TacticalLineArrowParams {
	color: string;
	strokeWidth: number;
	headSize: number;
	x1: number;
	y1: number;
	x2: number;
	y2: number;
}

const TACTICAL_LINE_ARROW_PARAMS: ParamDefinition<
	keyof TacticalLineArrowParams & string
>[] = [
	{ key: "color", label: "Color", type: "color", default: "#48a8ff" },
	{
		key: "strokeWidth",
		label: "Width",
		type: "number",
		default: 7,
		min: 1,
		max: 32,
		step: 1,
		shortLabel: "W",
	},
	{
		key: "headSize",
		label: "Head",
		type: "number",
		default: 20,
		min: 6,
		max: 72,
		step: 1,
		shortLabel: "H",
	},
	{
		key: "x1",
		label: "Start X",
		type: "number",
		default: 12,
		min: 0,
		max: 100,
		step: 1,
	},
	{
		key: "y1",
		label: "Start Y",
		type: "number",
		default: 50,
		min: 0,
		max: 100,
		step: 1,
	},
	{
		key: "x2",
		label: "End X",
		type: "number",
		default: 88,
		min: 0,
		max: 100,
		step: 1,
	},
	{
		key: "y2",
		label: "End Y",
		type: "number",
		default: 50,
		min: 0,
		max: 100,
		step: 1,
	},
];

export const tacticalLineArrowGraphicDefinition: GraphicDefinition = {
	id: "tactical-line-arrow",
	name: "Straight arrow",
	keywords: ["sports", "tactical", "arrow", "straight"],
	params: TACTICAL_LINE_ARROW_PARAMS,
	render({ ctx, params, width, height }) {
		const color = String(params.color ?? "#48a8ff");
		const strokeWidth = Math.max(1, Number(params.strokeWidth ?? 7));
		const headSize = Math.max(6, Number(params.headSize ?? 20));
		const x1 = (Number(params.x1 ?? 12) / 100) * width;
		const y1 = (Number(params.y1 ?? 50) / 100) * height;
		const x2 = (Number(params.x2 ?? 88) / 100) * width;
		const y2 = (Number(params.y2 ?? 50) / 100) * height;
		const angle = Math.atan2(y2 - y1, x2 - x1);
		const headAngle = Math.PI / 7;

		ctx.clearRect(0, 0, width, height);
		ctx.save();
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.strokeStyle = "rgba(0,0,0,0.35)";
		ctx.lineWidth = strokeWidth + 5;
		ctx.beginPath();
		ctx.moveTo(x1, y1);
		ctx.lineTo(x2, y2);
		ctx.stroke();
		ctx.strokeStyle = color;
		ctx.lineWidth = strokeWidth;
		ctx.beginPath();
		ctx.moveTo(x1, y1);
		ctx.lineTo(x2, y2);
		ctx.stroke();

		ctx.fillStyle = color;
		ctx.strokeStyle = "rgba(0,0,0,0.35)";
		ctx.lineWidth = Math.max(2, strokeWidth * 0.45);
		const head = new Path2D();
		head.moveTo(x2, y2);
		head.lineTo(
			x2 - Math.cos(angle - headAngle) * headSize,
			y2 - Math.sin(angle - headAngle) * headSize,
		);
		head.lineTo(
			x2 - Math.cos(angle + headAngle) * headSize,
			y2 - Math.sin(angle + headAngle) * headSize,
		);
		head.closePath();
		ctx.stroke(head);
		ctx.fill(head);
		ctx.restore();
	},
};
