"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useDeepCompareEffect from "use-deep-compare-effect";
import { useEditor } from "@/hooks/use-editor";
import { useRafLoop } from "@/hooks/use-raf-loop";
import { useContainerSize } from "@/hooks/use-container-size";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { CanvasRenderer } from "@/services/renderer/canvas-renderer";
import { TICKS_PER_SECOND } from "@/lib/wasm";
import type { RootNode } from "@/services/renderer/nodes/root-node";
import { buildScene } from "@/services/renderer/scene-builder";
import { PreviewInteractionOverlay } from "./preview-interaction-overlay";
import { BookmarkNoteOverlay } from "./bookmark-note-overlay";
import { GuideOverlay } from "./guide-overlay";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { usePreviewStore } from "@/stores/preview-store";
import { PreviewContextMenu } from "./context-menu";
import { PreviewToolbar } from "./toolbar";
import { TacticsAnalysisOverlay } from "./tactics-overlay";
import {
	TacticalClipsDrawer,
	TacticalEventsDrawer,
	TACTICAL_CLIPS_DRAWER_WIDTH,
} from "./clips-drawer";
import { useTacticsStore } from "@/stores/tactics-store";
import {
	alignTimeToFrame,
	getFrameDurationTicks,
	getTacticalAnalysisTimes,
	isTacticalAnalysisElement,
} from "@/lib/tactics/analysis";
import {
	PreviewViewportProvider,
	usePreviewViewport,
	usePreviewViewportState,
} from "./preview-viewport";
import { cn } from "@/utils/ui";

function usePreviewSize() {
	const canvasSize = useEditor(
		(e) => e.project.getActive()?.settings.canvasSize,
	);

	return {
		width: canvasSize?.width,
		height: canvasSize?.height,
	};
}

function normalizeWheelDelta({
	delta,
	deltaMode,
	pageSize,
}: {
	delta: number;
	deltaMode: number;
	pageSize: number;
}): number {
	if (deltaMode === WheelEvent.DOM_DELTA_LINE) {
		return delta * 16;
	}

	if (deltaMode === WheelEvent.DOM_DELTA_PAGE) {
		return delta * pageSize;
	}

	return delta;
}

export function PreviewPanel() {
	const editor = useEditor();
	const containerRef = useRef<HTMLDivElement>(null);
	const { enterFullscreen, exitFullscreen, isFullscreen, toggleFullscreen } =
		useFullscreen({
			containerRef,
		});
	const setAnalysisMode = useTacticsStore((state) => state.setAnalysisMode);
	const setClipsDrawerOpen = useTacticsStore(
		(state) => state.setClipsDrawerOpen,
	);
	const setEventsDrawerOpen = useTacticsStore(
		(state) => state.setEventsDrawerOpen,
	);
	const isAnalysisMode = useTacticsStore((state) => state.isAnalysisMode);
	const isClipsDrawerOpen = useTacticsStore((state) => state.isClipsDrawerOpen);
	const isEventsDrawerOpen = useTacticsStore(
		(state) => state.isEventsDrawerOpen,
	);
	const fullscreenDrawerInset =
		isFullscreen && (isClipsDrawerOpen || isEventsDrawerOpen)
			? TACTICAL_CLIPS_DRAWER_WIDTH + 16
			: 0;

	useEffect(() => {
		const handleFullscreenChange = () => {
			if (
				useTacticsStore.getState().isAnalysisMode &&
				document.fullscreenElement !== containerRef.current
			) {
				setAnalysisMode(false);
			}
		};

		document.addEventListener("fullscreenchange", handleFullscreenChange);
		return () => {
			document.removeEventListener("fullscreenchange", handleFullscreenChange);
		};
	}, [setAnalysisMode]);

	useEffect(() => {
		if (!isAnalysisMode) return;

		const selectedElements = editor.selection.getSelectedElements();
		const tacticalSelectedElements = editor.timeline
			.getElementsWithTracks({
				elements: selectedElements,
			})
			.filter(({ element }) => isTacticalAnalysisElement(element))
			.map(({ element, track }) => ({
				trackId: track.id,
				elementId: element.id,
			}));

		if (tacticalSelectedElements.length === selectedElements.length) return;

		editor.selection.setSelectedElements({
			elements: tacticalSelectedElements,
		});
	}, [editor, isAnalysisMode]);

	return (
		<div
			ref={containerRef}
			className="panel bg-background relative flex size-full min-h-0 min-w-0 flex-col rounded-sm border"
		>
			<PreviewCanvas
				containerRef={containerRef}
				fullscreenDrawerInset={fullscreenDrawerInset}
				onToggleTacticalMode={() => {
					if (isAnalysisMode) {
						setAnalysisMode(false);
						exitFullscreen();
						return;
					}
					setAnalysisMode(true);
					enterFullscreen();
				}}
				onOpenClips={() => setClipsDrawerOpen(true)}
				onOpenEvents={() => setEventsDrawerOpen(true)}
				onToggleFullscreen={toggleFullscreen}
			/>
			<TacticalClipsDrawer />
			<TacticalEventsDrawer />
			<ClipPlaybackController />
			<RenderTreeController />
		</div>
	);
}

function ClipPlaybackController() {
	const editor = useEditor();
	const [currentTime, setCurrentTime] = useState(() =>
		editor.playback.getCurrentTime(),
	);
	const isPlaying = useEditor((e) => e.playback.getIsPlaying());
	const fps = useEditor((e) => e.project.getActive().settings.fps);
	const clipPlaybackSession = useTacticsStore(
		(state) => state.clipPlaybackSession,
	);
	const consumeClipPauseTarget = useTacticsStore(
		(state) => state.consumeClipPauseTarget,
	);
	const clearClipPlaybackSession = useTacticsStore(
		(state) => state.clearClipPlaybackSession,
	);
	const handledPauseTargetRef = useRef<number | null>(null);
	const lastPauseKeyRef = useRef<string | null>(null);
	const frameDuration = useMemo(() => getFrameDurationTicks(fps), [fps]);

	const pauseTarget =
		clipPlaybackSession == null
			? null
			: (clipPlaybackSession.pauseTargets[
					clipPlaybackSession.nextPauseIndex
				] ?? null);

	useEffect(() => {
		const handlePlaybackTime = (event: Event) => {
			setCurrentTime((event as CustomEvent<{ time: number }>).detail.time);
		};

		window.addEventListener("playback-update", handlePlaybackTime);
		window.addEventListener("playback-seek", handlePlaybackTime);
		return () => {
			window.removeEventListener("playback-update", handlePlaybackTime);
			window.removeEventListener("playback-seek", handlePlaybackTime);
		};
	}, []);

	useEffect(() => {
		handledPauseTargetRef.current = null;
		lastPauseKeyRef.current = null;
	}, [clipPlaybackSession]);

	useEffect(() => {
		if (!clipPlaybackSession) return;
		if (
			currentTime < clipPlaybackSession.startTime - frameDuration ||
			currentTime > clipPlaybackSession.endTime + frameDuration
		) {
			clearClipPlaybackSession();
		}
	}, [
		clearClipPlaybackSession,
		clipPlaybackSession,
		currentTime,
		frameDuration,
	]);

	useEffect(() => {
		if (!clipPlaybackSession || pauseTarget == null || !isPlaying) return;
		const pauseKey = `${clipPlaybackSession.clipId}:${clipPlaybackSession.nextPauseIndex}:${pauseTarget}`;
		if (lastPauseKeyRef.current !== pauseKey) {
			handledPauseTargetRef.current = null;
			lastPauseKeyRef.current = pauseKey;
		}
		if (currentTime < pauseTarget) return;
		if (handledPauseTargetRef.current === pauseTarget) return;

		handledPauseTargetRef.current = pauseTarget;
		editor.playback.seek({ time: pauseTarget });
		editor.playback.pause();

		if (
			clipPlaybackSession.nextPauseIndex <
			clipPlaybackSession.pauseTargets.length - 1
		) {
			consumeClipPauseTarget();
			return;
		}

		clearClipPlaybackSession();
	}, [
		clearClipPlaybackSession,
		clipPlaybackSession,
		consumeClipPauseTarget,
		currentTime,
		editor,
		frameDuration,
		isPlaying,
		pauseTarget,
	]);

	return null;
}

function RenderTreeController() {
	const editor = useEditor();
	const tracks = useEditor(
		(e) => e.timeline.getPreviewTracks() ?? e.scenes.getActiveScene().tracks,
	);
	const mediaAssets = useEditor((e) => e.media.getAssets());
	const activeProject = useEditor((e) => e.project.getActive());

	const { width, height } = usePreviewSize();

	useDeepCompareEffect(() => {
		if (!activeProject) return;

		const duration = editor.timeline.getTotalDuration();
		const renderTree = buildScene({
			tracks,
			mediaAssets,
			duration,
			canvasSize: { width, height },
			background: activeProject.settings.background,
			isPreview: true,
		});

		editor.renderer.setRenderTree({ renderTree });
	}, [tracks, mediaAssets, activeProject?.settings.background, width, height]);

	return null;
}

function PreviewCanvas({
	containerRef,
	fullscreenDrawerInset,
	onToggleTacticalMode,
	onOpenClips,
	onOpenEvents,
	onToggleFullscreen,
}: {
	containerRef: React.RefObject<HTMLElement | null>;
	fullscreenDrawerInset: number;
	onToggleTacticalMode: () => void;
	onOpenClips: () => void;
	onOpenEvents: () => void;
	onToggleFullscreen: () => void;
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const viewportRef = useRef<HTMLDivElement>(null);
	const lastFrameRef = useRef(-1);
	const lastSceneRef = useRef<RootNode | null>(null);
	const renderingRef = useRef(false);
	const { width: nativeWidth, height: nativeHeight } = usePreviewSize();
	const viewportSize = useContainerSize({ containerRef: viewportRef });
	const editor = useEditor();
	const activeProject = useEditor((e) => e.project.getActive());
	const renderTree = useEditor((e) => e.renderer.getRenderTree());
	const { overlays } = usePreviewStore();
	const isAnalysisMode = useTacticsStore((state) => state.isAnalysisMode);
	const activeTacticalTool = useTacticsStore((state) => state.activeTool);
	const fps = activeProject.settings.fps;
	const tacticalTimelineInset = isAnalysisMode ? 34 : 0;
	const viewport = usePreviewViewportState({
		canvasHeight: nativeHeight,
		canvasWidth: nativeWidth,
		viewportHeight: Math.max(0, viewportSize.height - tacticalTimelineInset),
		viewportRef,
		viewportWidth: viewportSize.width,
	});

	const renderer = useMemo(() => {
		return new CanvasRenderer({
			width: nativeWidth,
			height: nativeHeight,
			fps,
		});
	}, [nativeWidth, nativeHeight, fps]);

	const render = useCallback(() => {
		if (canvasRef.current && renderTree && !renderingRef.current) {
			const renderTime = Math.min(
				editor.playback.getCurrentTime(),
				editor.timeline.getLastFrameTime(),
			);
			const ticksPerFrame = Math.round(
				(TICKS_PER_SECOND * renderer.fps.denominator) / renderer.fps.numerator,
			);
			const frame = Math.floor(renderTime / ticksPerFrame);

			if (
				frame !== lastFrameRef.current ||
				renderTree !== lastSceneRef.current
			) {
				renderingRef.current = true;
				lastSceneRef.current = renderTree;
				lastFrameRef.current = frame;
				renderer
					.renderToCanvas({
						node: renderTree,
						time: renderTime,
						targetCanvas: canvasRef.current,
					})
					.then(() => {
						renderingRef.current = false;
					});
			}
		}
	}, [renderer, renderTree, editor.playback, editor.timeline]);

	useRafLoop(render);

	useEffect(() => {
		const container = viewportRef.current;
		if (!container) return;

		let pendingZoomDelta = 0;
		let pendingPanDeltaX = 0;
		let pendingPanDeltaY = 0;
		let zoomRafId: ReturnType<typeof requestAnimationFrame> | null = null;
		let panRafId: ReturnType<typeof requestAnimationFrame> | null = null;

		const onWheel = (event: WheelEvent) => {
			const normalizedDeltaX = normalizeWheelDelta({
				delta: event.deltaX,
				deltaMode: event.deltaMode,
				pageSize: container.clientWidth,
			});
			const normalizedDeltaY = normalizeWheelDelta({
				delta: event.deltaY,
				deltaMode: event.deltaMode,
				pageSize: container.clientHeight,
			});
			const isZoomGesture = event.ctrlKey || event.metaKey;
			if (isZoomGesture) {
				event.preventDefault();
				pendingZoomDelta += normalizedDeltaY;

				if (zoomRafId === null) {
					zoomRafId = requestAnimationFrame(() => {
						const cappedDelta =
							Math.sign(pendingZoomDelta) *
							Math.min(Math.abs(pendingZoomDelta), 30);
						const zoomFactor = Math.exp(-cappedDelta / 300);

						viewport.scaleZoom({ factor: zoomFactor });
						pendingZoomDelta = 0;
						zoomRafId = null;
					});
				}

				return;
			}

			if (!viewport.canPan) {
				return;
			}

			if (normalizedDeltaX === 0 && normalizedDeltaY === 0) {
				return;
			}

			event.preventDefault();
			pendingPanDeltaX += normalizedDeltaX;
			pendingPanDeltaY += normalizedDeltaY;

			if (panRafId === null) {
				panRafId = requestAnimationFrame(() => {
					viewport.panByScreenDelta({
						deltaX: pendingPanDeltaX,
						deltaY: pendingPanDeltaY,
					});
					pendingPanDeltaX = 0;
					pendingPanDeltaY = 0;
					panRafId = null;
				});
			}
		};

		container.addEventListener("wheel", onWheel, {
			capture: true,
			passive: false,
		});

		return () => {
			container.removeEventListener("wheel", onWheel, {
				capture: true,
			});
			if (zoomRafId !== null) {
				cancelAnimationFrame(zoomRafId);
			}
			if (panRafId !== null) {
				cancelAnimationFrame(panRafId);
			}
		};
	}, [viewport.canPan, viewport.panByScreenDelta, viewport.scaleZoom]);

	return (
		<PreviewViewportProvider value={viewport}>
			<div className="flex size-full min-h-0 min-w-0 flex-col">
				<div
					className="flex min-h-0 min-w-0 flex-1 p-2 pb-0 transition-[padding] duration-200"
					style={{
						paddingRight:
							fullscreenDrawerInset > 0
								? `${fullscreenDrawerInset + 8}px`
								: undefined,
					}}
				>
					<ContextMenu>
						<ContextMenuTrigger asChild>
							<div
								ref={viewportRef}
								className="relative flex size-full min-h-0 min-w-0 items-center justify-center overflow-hidden"
							>
								<canvas
									ref={canvasRef}
									width={nativeWidth}
									height={nativeHeight}
									className="absolute block border"
									style={{
										left: viewport.sceneLeft,
										top: viewport.sceneTop,
										width: viewport.sceneWidth,
										height: viewport.sceneHeight,
										background:
											activeProject.settings.background.type === "blur"
												? "transparent"
												: activeProject?.settings.background.color,
									}}
								/>
								{isAnalysisMode ? (
									<>
										<GuideOverlay />
										<TacticalTimelineOverlay />
										{activeTacticalTool === "select" && (
											<PreviewInteractionOverlay
												elementFilter={isTacticalAnalysisElement}
											/>
										)}
										<TacticsAnalysisOverlay />
									</>
								) : (
									<>
										<GuideOverlay />
										<PreviewInteractionOverlay />
									</>
								)}
								{overlays.bookmarks && <BookmarkNoteOverlay />}
							</div>
						</ContextMenuTrigger>
						<PreviewContextMenu
							onToggleFullscreen={onToggleFullscreen}
							containerRef={containerRef}
						/>
					</ContextMenu>
				</div>
				<PreviewToolbar
					fullscreenDrawerInset={fullscreenDrawerInset}
					isTacticalMode={isAnalysisMode}
					onToggleTacticalMode={onToggleTacticalMode}
					onOpenClips={onOpenClips}
					onOpenEvents={onOpenEvents}
					onToggleFullscreen={onToggleFullscreen}
				/>
			</div>
		</PreviewViewportProvider>
	);
}

function TacticalTimelineOverlay() {
	const editor = useEditor();
	const viewport = usePreviewViewport();
	const activeScene = useEditor((e) => e.scenes.getActiveScene());
	const fps = useEditor((e) => e.project.getActive().settings.fps);
	const totalDuration = useEditor((e) => e.timeline.getTotalDuration());
	const [currentTime, setCurrentTime] = useState(() =>
		editor.playback.getCurrentTime(),
	);

	useEffect(() => {
		const handlePlaybackTime = (event: Event) => {
			setCurrentTime((event as CustomEvent<{ time: number }>).detail.time);
		};

		window.addEventListener("playback-update", handlePlaybackTime);
		window.addEventListener("playback-seek", handlePlaybackTime);
		return () => {
			window.removeEventListener("playback-update", handlePlaybackTime);
			window.removeEventListener("playback-seek", handlePlaybackTime);
		};
	}, []);

	const tacticalTimes = useMemo(
		() => getTacticalAnalysisTimes({ tracks: activeScene.tracks, fps }),
		[activeScene.tracks, fps],
	);
	const eventTimes = useMemo(
		() =>
			(activeScene.events ?? []).map((event) =>
				alignTimeToFrame({ time: event.time, fps }),
			),
		[activeScene.events, fps],
	);
	const markerTimes = useMemo(
		() => [...new Set([...tacticalTimes, ...eventTimes])].sort((a, b) => a - b),
		[tacticalTimes, eventTimes],
	);

	if (totalDuration <= 0 || viewport.sceneWidth <= 0) return null;

	const currentPercent = Math.max(
		0,
		Math.min(100, (currentTime / totalDuration) * 100),
	);

	const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0) return;
		const rect = event.currentTarget.getBoundingClientRect();
		const percent = Math.max(
			0,
			Math.min(1, (event.clientX - rect.left) / rect.width),
		);
		editor.playback.seek({ time: Math.round(totalDuration * percent) });
		event.preventDefault();
		event.stopPropagation();
	};

	return (
		<div
			className="absolute z-60"
			style={{
				left: viewport.sceneLeft,
				top: viewport.sceneTop + viewport.sceneHeight + 8,
				width: viewport.sceneWidth,
			}}
		>
			<div
				className="group relative h-6 cursor-pointer"
				onPointerDown={handlePointerDown}
				onContextMenu={(event) => {
					event.preventDefault();
					event.stopPropagation();
				}}
			>
				<div className="absolute top-1/2 right-0 left-0 h-1 -translate-y-1/2 rounded-full bg-black/45 shadow-[0_0_0_1px_rgba(255,255,255,0.16)]" />
				<div
					className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-white/80"
					style={{ width: `${currentPercent}%` }}
				/>
				{markerTimes.map((time) => {
					const markerPercent = Math.max(
						0,
						Math.min(100, (time / totalDuration) * 100),
					);
					const clipTags = [
						...new Set(
							(activeScene.clips ?? [])
								.filter(
									(clip) => time >= clip.startTime && time <= clip.endTime,
								)
								.map((clip) => clip.tag),
						),
					];
					const eventTags = [
						...new Set(
							(activeScene.events ?? [])
								.filter(
									(event) =>
										alignTimeToFrame({ time: event.time, fps }) === time,
								)
								.map((event) => event.tag),
						),
					];
					const tags = [...eventTags, ...clipTags];
					const label = tags.length > 0 ? tags.join(", ") : "No clip";
					const hasEvent = eventTags.length > 0;
					return (
						<button
							aria-label="Jump to tactical analysis"
							className={cn(
								"group/marker absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/45 shadow-[0_0_0_1px_rgba(255,255,255,0.65)] transition-transform hover:scale-125",
								hasEvent ? "bg-emerald-300" : "bg-white",
							)}
							key={time}
							style={{ left: `${markerPercent}%` }}
							title={label}
							type="button"
							onPointerDown={(event) => {
								editor.playback.seek({ time });
								event.preventDefault();
								event.stopPropagation();
							}}
						>
							<span className="pointer-events-none absolute bottom-full left-1/2 mb-2 hidden max-w-48 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/80 px-2 py-1 text-xs text-white shadow-lg group-hover/marker:block">
								{label}
							</span>
						</button>
					);
				})}
				<div
					className="pointer-events-none absolute top-1/2 h-4 w-px -translate-y-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
					style={{ left: `${currentPercent}%` }}
				/>
			</div>
		</div>
	);
}
