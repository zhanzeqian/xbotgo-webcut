import type { CanvasRenderer } from "../canvas-renderer";
import {
	effectsRegistry,
	resolveEffectPasses,
	TACTICAL_MAGNIFIER_EFFECT,
	TACTICAL_ZOOM_EFFECT,
} from "@/lib/effects";
import type { ParamValues } from "@/lib/params";
import { BaseNode } from "./base-node";
import { gpuRenderer } from "../gpu-renderer";

const TIME_EPSILON = 1e-6;

export type EffectLayerNodeParams = {
	effectType: string;
	effectParams: ParamValues;
	timeOffset: number;
	duration: number;
};

function isInRange({
	time,
	timeOffset,
	duration,
}: {
	time: number;
	timeOffset: number;
	duration: number;
}): boolean {
	return (
		time >= timeOffset - TIME_EPSILON &&
		time < timeOffset + duration + TIME_EPSILON
	);
}

// snapshots whatever is currently on the canvas, applies the effect, draws it back
export class EffectLayerNode extends BaseNode<EffectLayerNodeParams> {
	private renderTacticalMagnifier({
		renderer,
	}: {
		renderer: CanvasRenderer;
	}): void {
		const source = renderer.context.canvas as CanvasImageSource;
		const params = this.params.effectParams;
		const centerX =
			(Math.max(0, Math.min(100, Number(params.centerX ?? 50))) / 100) *
			renderer.width;
		const centerY =
			(Math.max(0, Math.min(100, Number(params.centerY ?? 50))) / 100) *
			renderer.height;
		const radiusPercent =
			Math.max(3, Math.min(35, Number(params.radius ?? 9))) / 100;
		const radius = Math.max(
			12,
			Math.min(renderer.width, renderer.height) * radiusPercent,
		);
		const zoom = Math.max(1.1, Math.min(5, Number(params.zoom ?? 2)));
		const borderColor = String(params.borderColor ?? "#111111");
		const cropRadius = radius / zoom;
		const sourceLeft = Math.max(
			0,
			Math.min(renderer.width - cropRadius * 2, centerX - cropRadius),
		);
		const sourceTop = Math.max(
			0,
			Math.min(renderer.height - cropRadius * 2, centerY - cropRadius),
		);

		renderer.context.save();
		renderer.context.beginPath();
		renderer.context.arc(centerX, centerY, radius, 0, Math.PI * 2);
		renderer.context.clip();
		renderer.context.drawImage(
			source,
			sourceLeft,
			sourceTop,
			cropRadius * 2,
			cropRadius * 2,
			centerX - radius,
			centerY - radius,
			radius * 2,
			radius * 2,
		);
		renderer.context.restore();

		renderer.context.save();
		renderer.context.lineWidth = Math.max(
			3,
			Math.min(renderer.width, renderer.height) * 0.004,
		);
		renderer.context.strokeStyle = "rgba(255, 255, 255, 0.85)";
		renderer.context.beginPath();
		renderer.context.arc(
			centerX,
			centerY,
			radius + renderer.context.lineWidth,
			0,
			Math.PI * 2,
		);
		renderer.context.stroke();
		renderer.context.lineWidth = Math.max(
			3,
			Math.min(renderer.width, renderer.height) * 0.005,
		);
		renderer.context.strokeStyle = borderColor;
		renderer.context.beginPath();
		renderer.context.arc(centerX, centerY, radius, 0, Math.PI * 2);
		renderer.context.stroke();
		renderer.context.restore();
	}

	private renderTacticalZoom({ renderer }: { renderer: CanvasRenderer }): void {
		const source = renderer.context.canvas as CanvasImageSource;
		const params = this.params.effectParams;
		const sourceX =
			Math.max(0, Math.min(100, Number(params.sourceX ?? 50))) / 100;
		const sourceY =
			Math.max(0, Math.min(100, Number(params.sourceY ?? 50))) / 100;
		const sourceSize =
			Math.max(8, Math.min(80, Number(params.sourceSize ?? 28))) / 100;
		const zoom = Math.max(1.1, Math.min(5, Number(params.zoom ?? 2.2)));
		const outputX =
			Math.max(0, Math.min(100, Number(params.outputX ?? 74))) / 100;
		const outputY =
			Math.max(0, Math.min(100, Number(params.outputY ?? 27))) / 100;
		const outputSize =
			Math.max(16, Math.min(70, Number(params.outputSize ?? 34))) / 100;
		const borderColor = String(params.borderColor ?? "#f8d34a");

		const canvasMin = Math.min(renderer.width, renderer.height);
		const cropSize = Math.max(1, (canvasMin * sourceSize) / zoom);
		const sourceLeft = Math.max(
			0,
			Math.min(
				renderer.width - cropSize,
				renderer.width * sourceX - cropSize / 2,
			),
		);
		const sourceTop = Math.max(
			0,
			Math.min(
				renderer.height - cropSize,
				renderer.height * sourceY - cropSize / 2,
			),
		);
		const insetSize = Math.max(1, canvasMin * outputSize);
		const insetLeft = Math.max(
			0,
			Math.min(
				renderer.width - insetSize,
				renderer.width * outputX - insetSize / 2,
			),
		);
		const insetTop = Math.max(
			0,
			Math.min(
				renderer.height - insetSize,
				renderer.height * outputY - insetSize / 2,
			),
		);

		renderer.context.save();
		renderer.context.fillStyle = "rgba(0, 0, 0, 0.28)";
		renderer.context.fillRect(
			insetLeft - 8,
			insetTop - 8,
			insetSize + 16,
			insetSize + 16,
		);
		renderer.context.drawImage(
			source,
			sourceLeft,
			sourceTop,
			cropSize,
			cropSize,
			insetLeft,
			insetTop,
			insetSize,
			insetSize,
		);
		renderer.context.lineWidth = Math.max(4, canvasMin * 0.006);
		renderer.context.strokeStyle = borderColor;
		renderer.context.strokeRect(insetLeft, insetTop, insetSize, insetSize);
		renderer.context.setLineDash([12, 10]);
		renderer.context.lineWidth = Math.max(2, canvasMin * 0.003);
		renderer.context.strokeStyle = "rgba(255, 255, 255, 0.8)";
		renderer.context.strokeRect(sourceLeft, sourceTop, cropSize, cropSize);
		renderer.context.restore();
	}

	async render({
		renderer,
		time,
	}: {
		renderer: CanvasRenderer;
		time: number;
	}): Promise<void> {
		if (
			!isInRange({
				time,
				timeOffset: this.params.timeOffset,
				duration: this.params.duration,
			})
		) {
			return;
		}

		if (this.params.effectType === TACTICAL_MAGNIFIER_EFFECT) {
			this.renderTacticalMagnifier({ renderer });
			return;
		}

		if (this.params.effectType === TACTICAL_ZOOM_EFFECT) {
			this.renderTacticalZoom({ renderer });
			return;
		}

		const source = renderer.context.canvas as CanvasImageSource;

		const effectDefinition = effectsRegistry.get(this.params.effectType);

		const passes = resolveEffectPasses({
			definition: effectDefinition,
			effectParams: this.params.effectParams,
			width: renderer.width,
			height: renderer.height,
		});
		if (passes.length === 0) {
			return;
		}
		const effectResult = gpuRenderer.applyEffect({
			source,
			width: renderer.width,
			height: renderer.height,
			passes,
		});

		renderer.context.save();
		renderer.context.clearRect(0, 0, renderer.width, renderer.height);
		renderer.context.drawImage(
			effectResult,
			0,
			0,
			renderer.width,
			renderer.height,
		);
		renderer.context.restore();
	}
}
