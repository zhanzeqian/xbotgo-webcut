import { getFrameTime } from "@/lib/timeline/bookmarks";
import type {
	EffectElement,
	GraphicElement,
	SceneTracks,
} from "@/lib/timeline";
import { TICKS_PER_SECOND } from "@/lib/wasm";
import type { FrameRate } from "opencut-wasm";

function isTacticalGraphicElement(element: GraphicElement): boolean {
	return element.definitionId.startsWith("tactical-");
}

function isTacticalEffectElement(element: EffectElement): boolean {
	return element.effectType.startsWith("tactical-");
}

export function isTacticalAnalysisElement(element: {
	type: string;
	definitionId?: string;
	effectType?: string;
}): boolean {
	if (element.type === "graphic" && element.definitionId) {
		return isTacticalGraphicElement(element as GraphicElement);
	}

	if (element.type === "effect" && element.effectType) {
		return isTacticalEffectElement(element as EffectElement);
	}

	return false;
}

export function getFrameDurationTicks(fps: FrameRate): number {
	return Math.max(
		1,
		Math.round((TICKS_PER_SECOND * fps.denominator) / fps.numerator),
	);
}

export function alignTimeToFrame({
	time,
	fps,
}: {
	time: number;
	fps: FrameRate;
}): number {
	return getFrameTime({ time, fps });
}

export function getClipTacticalPauseTimes({
	tracks,
	clipStartTime,
	clipEndTime,
	fps,
}: {
	tracks: SceneTracks;
	clipStartTime: number;
	clipEndTime: number;
	fps: FrameRate;
}): number[] {
	return getTacticalAnalysisTimes({ tracks, fps }).filter(
		(frameTime) => frameTime >= clipStartTime && frameTime <= clipEndTime,
	);
}

export function getTacticalAnalysisTimes({
	tracks,
	fps,
}: {
	tracks: SceneTracks;
	fps: FrameRate;
}): number[] {
	const times = new Set<number>();

	for (const track of tracks.overlay) {
		if (track.type !== "graphic" && track.type !== "effect") {
			continue;
		}

		for (const element of track.elements) {
			if (!isTacticalAnalysisElement(element)) continue;
			const frameTime = alignTimeToFrame({ time: element.startTime, fps });
			times.add(frameTime);
		}
	}

	return [...times].sort((a, b) => a - b);
}
