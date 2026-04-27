"use client";

import { useCallback, useRef, useState } from "react";
import {
	ArrowUpRight,
	Brush,
	MousePointer2,
	Redo2,
	Search,
	Spotlight,
	Undo2,
	X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/hooks/use-editor";
import { usePreviewViewport } from "./preview-viewport";
import { useTacticsStore, type TacticalTool } from "@/stores/tactics-store";
import type { ParamValues } from "@/lib/params";
import {
	buildEffectElement,
	buildGraphicElement,
} from "@/lib/timeline/element-utils";
import { TACTICAL_MAGNIFIER_EFFECT } from "@/lib/effects";
import { TICKS_PER_SECOND } from "@/lib/wasm";
import { alignTimeToFrame } from "@/lib/tactics/analysis";
import { cn } from "@/utils/ui";

const GRAPHIC_SOURCE_SIZE = 512;
const MIN_DRAG_DISTANCE = 8;
const DEFAULT_SPOTLIGHT_HEIGHT = 280;
const MIN_SPOTLIGHT_WIDTH = 80;
const MIN_SPOTLIGHT_HEIGHT = 160;
const TARGET_ARROW_STROKE_PX = 7;
const TARGET_FREEHAND_STROKE_PX = 6;
const TARGET_ARROW_HEAD_PX = 24;
const TACTICAL_ANALYSIS_DURATION = TICKS_PER_SECOND;

type CanvasPoint = { x: number; y: number };

type DrawSession = {
	pointerId: number;
	points: CanvasPoint[];
	tool: TacticalTool;
};

const TOOL_CONFIG: Array<{
	tool: TacticalTool;
	label: string;
	icon: React.ComponentType<{ className?: string }>;
}> = [
	{ tool: "select", label: "Select / move", icon: MousePointer2 },
	{ tool: "arrow", label: "Straight arrow", icon: ArrowUpRight },
	{ tool: "freehand", label: "Freehand pen", icon: Brush },
	{ tool: "magnifier", label: "Local magnifier", icon: Search },
	{ tool: "spotlight", label: "Spotlight cylinder", icon: Spotlight },
];

function distance(a: CanvasPoint, b: CanvasPoint): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function getBounds(points: CanvasPoint[], padding: number) {
	const minX = Math.min(...points.map((point) => point.x)) - padding;
	const maxX = Math.max(...points.map((point) => point.x)) + padding;
	const minY = Math.min(...points.map((point) => point.y)) - padding;
	const maxY = Math.max(...points.map((point) => point.y)) + padding;
	return {
		left: minX,
		top: minY,
		width: Math.max(1, maxX - minX),
		height: Math.max(1, maxY - minY),
	};
}

function pointsToParamString({
	points,
	bounds,
}: {
	points: CanvasPoint[];
	bounds: ReturnType<typeof getBounds>;
}): string {
	return points
		.map((point) => {
			const x = ((point.x - bounds.left) / bounds.width) * 100;
			const y = ((point.y - bounds.top) / bounds.height) * 100;
			return `${x.toFixed(2)},${y.toFixed(2)}`;
		})
		.join(" ");
}

function buildTransform({
	bounds,
	canvasWidth,
	canvasHeight,
}: {
	bounds: ReturnType<typeof getBounds>;
	canvasWidth: number;
	canvasHeight: number;
}) {
	const containScale = Math.min(
		canvasWidth / GRAPHIC_SOURCE_SIZE,
		canvasHeight / GRAPHIC_SOURCE_SIZE,
	);
	const centerX = bounds.left + bounds.width / 2;
	const centerY = bounds.top + bounds.height / 2;

	return {
		scaleX: bounds.width / (GRAPHIC_SOURCE_SIZE * containScale),
		scaleY: bounds.height / (GRAPHIC_SOURCE_SIZE * containScale),
		position: {
			x: centerX - canvasWidth / 2,
			y: centerY - canvasHeight / 2,
		},
		rotate: 0,
	};
}

function sourcePixelsForScreenPixels({
	bounds,
	screenPixels,
}: {
	bounds: ReturnType<typeof getBounds>;
	screenPixels: number;
}): number {
	const scale = Math.max(
		0.001,
		Math.min(
			bounds.width / GRAPHIC_SOURCE_SIZE,
			bounds.height / GRAPHIC_SOURCE_SIZE,
		),
	);
	return Math.max(1, screenPixels / scale);
}

function buildSpotlightBounds({
	first,
	last,
	canvasHeight,
}: {
	first: CanvasPoint;
	last: CanvasPoint;
	canvasHeight: number;
}) {
	const rawWidth = Math.abs(last.x - first.x);
	const width = Math.max(MIN_SPOTLIGHT_WIDTH, rawWidth);
	const centerX = rawWidth === 0 ? first.x : (first.x + last.x) / 2;
	const left = centerX - width / 2;
	const targetBottom = Math.max(first.y, last.y, DEFAULT_SPOTLIGHT_HEIGHT);
	const height = Math.max(
		MIN_SPOTLIGHT_HEIGHT,
		Math.min(canvasHeight, targetBottom),
	);

	return {
		left,
		top: 0,
		width,
		height,
	};
}

export function TacticsAnalysisOverlay() {
	const editor = useEditor();
	const viewport = usePreviewViewport();
	const { activeTool, color, setActiveTool, setAnalysisMode } =
		useTacticsStore();
	const [sessionPoints, setSessionPoints] = useState<CanvasPoint[]>([]);
	const sessionRef = useRef<DrawSession | null>(null);

	const activeProject = useEditor((e) => e.project.getActive());
	const canvasSize = activeProject.settings.canvasSize;
	const fps = activeProject.settings.fps;

	const getCanvasPoint = useCallback(
		(event: React.PointerEvent): CanvasPoint | null => {
			const point = viewport.screenToCanvas({
				clientX: event.clientX,
				clientY: event.clientY,
			});
			if (!point) return null;
			if (
				point.x < 0 ||
				point.y < 0 ||
				point.x > canvasSize.width ||
				point.y > canvasSize.height
			) {
				return null;
			}
			return point;
		},
		[canvasSize.height, canvasSize.width, viewport],
	);

	const insertTacticalGraphic = useCallback(
		({ tool, points }: { tool: TacticalTool; points: CanvasPoint[] }) => {
			if (points.length === 0) return;

			const startTime = alignTimeToFrame({
				time: editor.playback.getCurrentTime(),
				fps,
			});
			let definitionId = "";
			let name = "";
			let params: ParamValues = {};
			let bounds = getBounds(points, 24);

			if (tool === "arrow") {
				const [start, end] = [points[0], points[points.length - 1]];
				if (distance(start, end) < MIN_DRAG_DISTANCE) return;
				bounds = getBounds([start, end], 48);
				const strokeWidth = sourcePixelsForScreenPixels({
					bounds,
					screenPixels: TARGET_ARROW_STROKE_PX,
				});
				const encoded = pointsToParamString({ points: [start, end], bounds });
				const [startToken, endToken] = encoded.split(" ");
				const [x1, y1] = startToken.split(",").map(Number);
				const [x2, y2] = endToken.split(",").map(Number);
				definitionId = "tactical-line-arrow";
				name = "Tactical arrow";
				params = {
					color,
					strokeWidth,
					headSize: sourcePixelsForScreenPixels({
						bounds,
						screenPixels: TARGET_ARROW_HEAD_PX,
					}),
					x1,
					y1,
					x2,
					y2,
				};
			}

			if (tool === "freehand") {
				if (
					points.length < 2 ||
					distance(points[0], points[points.length - 1]) < MIN_DRAG_DISTANCE
				) {
					return;
				}
				bounds = getBounds(points, 36);
				const strokeWidth = sourcePixelsForScreenPixels({
					bounds,
					screenPixels: TARGET_FREEHAND_STROKE_PX,
				});
				definitionId = "tactical-freehand";
				name = "Freehand tactic";
				params = {
					color,
					strokeWidth,
					points: pointsToParamString({ points, bounds }),
				};
			}

			if (tool === "spotlight") {
				const first = points[0];
				const last = points[points.length - 1] ?? first;
				if (Math.abs(last.x - first.x) < MIN_DRAG_DISTANCE) return;
				bounds = buildSpotlightBounds({
					first,
					last,
					canvasHeight: canvasSize.height,
				});
				definitionId = "tactical-spotlight";
				name = "Spotlight";
				params = {
					color: "#ffffff",
					fillOpacity: 0.28,
					strokeOpacity: 0.55,
				};
			}

			if (tool === "magnifier") {
				const center = points[0];
				const edge = points[points.length - 1] ?? center;
				const radiusPx = Math.max(36, distance(center, edge));
				const element = buildEffectElement({
					effectType: TACTICAL_MAGNIFIER_EFFECT,
					startTime,
					duration: TACTICAL_ANALYSIS_DURATION,
				});
				element.params = {
					...element.params,
					centerX: (center.x / canvasSize.width) * 100,
					centerY: (center.y / canvasSize.height) * 100,
					radius:
						(radiusPx / Math.min(canvasSize.width, canvasSize.height)) * 100,
					zoom: 2.1,
					borderColor: "#111111",
				};
				editor.timeline.insertElement({
					placement: { mode: "auto", trackType: "effect" },
					element,
				});
				return;
			}

			const element = buildGraphicElement({
				definitionId,
				name,
				startTime,
				params,
			});
			element.duration = TACTICAL_ANALYSIS_DURATION;
			element.transform = buildTransform({
				bounds,
				canvasWidth: canvasSize.width,
				canvasHeight: canvasSize.height,
			});

			editor.timeline.insertElement({
				placement: { mode: "auto", trackType: "graphic" },
				element,
			});
		},
		[canvasSize.height, canvasSize.width, color, editor, fps],
	);

	const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0) return;
		const point = getCanvasPoint(event);
		if (!point) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		sessionRef.current = {
			pointerId: event.pointerId,
			points: [point],
			tool: activeTool,
		};
		setSessionPoints([point]);
		event.preventDefault();
		event.stopPropagation();
	};

	const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		const session = sessionRef.current;
		if (!session || session.pointerId !== event.pointerId) return;
		const point = getCanvasPoint(event);
		if (!point) return;
		const nextPoints =
			session.tool === "freehand"
				? [...session.points, point]
				: [session.points[0], point];
		session.points = nextPoints;
		setSessionPoints(nextPoints);
		event.preventDefault();
		event.stopPropagation();
	};

	const finishSession = (event: React.PointerEvent<HTMLDivElement>) => {
		const session = sessionRef.current;
		if (!session || session.pointerId !== event.pointerId) return;
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		insertTacticalGraphic({ tool: session.tool, points: session.points });
		sessionRef.current = null;
		setSessionPoints([]);
		event.preventDefault();
		event.stopPropagation();
	};

	return (
		<div className="pointer-events-none absolute inset-0 z-50">
			<div className="pointer-events-auto absolute left-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2 rounded-xl bg-black/70 p-2 shadow-2xl backdrop-blur-md">
				{TOOL_CONFIG.map((item) => {
					const Icon = item.icon;
					return (
						<Button
							key={item.tool}
							size="icon"
							variant={activeTool === item.tool ? "secondary" : "ghost"}
							className={cn(
								"size-9 rounded-md text-white hover:bg-white/15 hover:text-white",
								activeTool === item.tool &&
									"bg-white text-black hover:bg-white",
							)}
							title={item.label}
							onClick={() => setActiveTool(item.tool)}
						>
							<Icon className="size-4" />
						</Button>
					);
				})}
				<div className="my-1 h-px bg-white/20" />
				<input
					aria-label="Tactical color"
					className="size-9 cursor-pointer rounded-md border border-white/20 bg-transparent p-1"
					type="color"
					value={color}
					onChange={(event) =>
						useTacticsStore.getState().setColor(event.target.value)
					}
				/>
				<Button
					size="icon"
					variant="ghost"
					className="size-9 rounded-md text-white hover:bg-white/15 hover:text-white"
					title="Undo"
					onClick={() => editor.command.undo()}
				>
					<Undo2 className="size-4" />
				</Button>
				<Button
					size="icon"
					variant="ghost"
					className="size-9 rounded-md text-white hover:bg-white/15 hover:text-white"
					title="Redo"
					onClick={() => editor.command.redo()}
				>
					<Redo2 className="size-4" />
				</Button>
				<Button
					size="icon"
					variant="ghost"
					className="size-9 rounded-md text-white hover:bg-white/15 hover:text-white"
					title="Exit tactical analysis"
					onClick={() => setAnalysisMode(false)}
				>
					<X className="size-4" />
				</Button>
			</div>
			{activeTool !== "select" && (
				<div
					className="pointer-events-auto absolute inset-0 cursor-crosshair"
					role="application"
					aria-label="Tactical drawing canvas"
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={finishSession}
					onPointerCancel={finishSession}
					onContextMenu={(event) => event.preventDefault()}
				>
					<TacticalDrawingPreview
						points={sessionPoints}
						tool={activeTool}
						color={color}
					/>
				</div>
			)}
			<div className="pointer-events-none absolute bottom-4 left-4 rounded-md bg-black/60 px-3 py-1.5 text-xs text-white shadow-lg">
				{activeTool === "select"
					? "Select mode: move, resize, delete, undo or redo annotations."
					: "Tactical analysis mode: draw directly on the video."}
			</div>
		</div>
	);
}

function TacticalDrawingPreview({
	points,
	tool,
	color,
}: {
	points: CanvasPoint[];
	tool: TacticalTool;
	color: string;
}) {
	const viewport = usePreviewViewport();
	if (points.length === 0) return null;
	const overlayPoints = points.map((point) =>
		viewport.canvasToOverlay({ canvasX: point.x, canvasY: point.y }),
	);
	const linePoints =
		tool === "freehand"
			? overlayPoints
			: [overlayPoints[0], overlayPoints[overlayPoints.length - 1]];
	const path = linePoints
		.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
		.join(" ");

	if (tool === "spotlight") {
		const first = overlayPoints[0];
		const last = overlayPoints.at(-1) ?? first;
		const rawWidth = Math.abs(last.x - first.x);
		const width = Math.max(1, rawWidth);
		const centerX = rawWidth === 0 ? first.x : (first.x + last.x) / 2;
		const left = centerX - width / 2;
		const height = Math.max(
			MIN_SPOTLIGHT_HEIGHT,
			Math.max(first.y, last.y, DEFAULT_SPOTLIGHT_HEIGHT),
		);
		const beamWidth = width;
		const beamLeft = left;
		const capHeight = Math.max(16, Math.min(34, width * 0.14));
		const capVisualHeight = capHeight * 0.72;
		const capTop = height - capVisualHeight;
		const beamBottom = capTop + capVisualHeight * 0.32;
		return (
			<div className="pointer-events-none absolute inset-x-0 top-0">
				<div
					className="absolute"
					style={{
						left: beamLeft,
						top: 0,
						width: beamWidth,
						height: Math.max(40, beamBottom),
						background:
							"linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.24) 56%, rgba(255,255,255,0.18) 82%, rgba(255,255,255,0.08) 100%)",
						boxShadow: "0 0 36px rgba(255,255,255,0.18)",
						filter: "blur(0.4px)",
					}}
				/>
				<div
					className="absolute"
					style={{
						left,
						top: capTop - capVisualHeight * 0.08,
						width,
						height: capVisualHeight * 0.34,
						background:
							"linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.1) 56%, rgba(255,255,255,0) 100%)",
						filter: "blur(1px)",
					}}
				/>
				<div
					className="absolute overflow-hidden rounded-full"
					style={{
						left,
						top: capTop,
						width,
						height: capVisualHeight,
					}}
				>
					<div
						className="absolute inset-x-0 top-0"
						style={{
							height: "52%",
							background:
								"linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.2) 70%, rgba(255,255,255,0) 100%)",
						}}
					/>
					<div
						className="absolute inset-0 rounded-full border border-white/20"
						style={{
							background:
								"radial-gradient(ellipse at center, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.16) 48%, rgba(255,255,255,0) 100%)",
							boxShadow: "0 0 24px rgba(255,255,255,0.2)",
						}}
					/>
				</div>
			</div>
		);
	}

	if (tool === "magnifier") {
		const center = overlayPoints[0];
		const edge = overlayPoints.at(-1) ?? center;
		const radius = Math.max(24, distance(center, edge));
		return (
			<div
				className="pointer-events-none absolute rounded-full border-3 border-black bg-white/10 shadow-[0_0_0_2px_rgba(255,255,255,0.75)]"
				style={{
					left: center.x - radius,
					top: center.y - radius,
					width: radius * 2,
					height: radius * 2,
				}}
			/>
		);
	}

	return (
		<svg
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 size-full"
		>
			<path
				d={path}
				fill="none"
				stroke="rgba(0,0,0,0.35)"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth={tool === "arrow" ? 12 : 11}
			/>
			<path
				d={path}
				fill="none"
				markerEnd={
					tool === "arrow" ? "url(#tactical-preview-arrow)" : undefined
				}
				stroke={color}
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth={tool === "arrow" ? 7 : 6}
			/>
			<defs>
				<marker
					id="tactical-preview-arrow"
					markerHeight="12"
					markerWidth="12"
					orient="auto"
					refX="10"
					refY="6"
				>
					<path d="M2,2 L10,6 L2,10 Z" fill={color} />
				</marker>
			</defs>
		</svg>
	);
}
