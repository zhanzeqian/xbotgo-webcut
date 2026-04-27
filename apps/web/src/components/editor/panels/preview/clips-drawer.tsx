"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import { useEditor } from "@/hooks/use-editor";
import { useTacticsStore } from "@/stores/tactics-store";
import type { TacticalClip } from "@/lib/timeline";
import { TICKS_PER_SECOND } from "@/lib/wasm";
import {
	alignTimeToFrame,
	getClipTacticalPauseTimes,
	getFrameDurationTicks,
} from "@/lib/tactics/analysis";
import { cn } from "@/utils/ui";
import type { FrameRate } from "opencut-wasm";
import { formatTimecode } from "opencut-wasm";
import { generateUUID } from "@/utils/id";
import { Clock3, Film, Plus, Trash2 } from "lucide-react";

const CLIP_PRE_ROLL_TICKS = 5 * TICKS_PER_SECOND;
const CLIP_POST_ROLL_TICKS = 5 * TICKS_PER_SECOND;
const CLIP_MIN_DURATION_TICKS = TICKS_PER_SECOND;
export const TACTICAL_CLIPS_DRAWER_WIDTH = 360;

const CLIP_TAGS = [
	"Attack",
	"Corner",
	"Defence",
	"Freekick",
	"Goal",
	"Goal kick",
	"Half end",
	"Kickoff",
	"Penalty kick",
	"Red card",
	"Shot on goal",
	"Yellow card",
];

function formatClipTime(time: number, fps: FrameRate) {
	return formatTimecode({
		time,
		format: "MM:SS",
		rate: fps,
	});
}

function clampClipRange({
	startTime,
	endTime,
	totalDuration,
}: {
	startTime: number;
	endTime: number;
	totalDuration: number;
}) {
	const safeEnd = Math.max(CLIP_MIN_DURATION_TICKS, totalDuration);
	const start = Math.max(
		0,
		Math.min(startTime, safeEnd - CLIP_MIN_DURATION_TICKS),
	);
	const end = Math.max(
		start + CLIP_MIN_DURATION_TICKS,
		Math.min(endTime, safeEnd),
	);
	return { startTime: start, endTime: end };
}

function alignClipRangeToFrames({
	startTime,
	endTime,
	totalDuration,
	fps,
}: {
	startTime: number;
	endTime: number;
	totalDuration: number;
	fps: FrameRate;
}) {
	const frameDuration = getFrameDurationTicks(fps);
	const alignedStart = alignTimeToFrame({ time: startTime, fps });
	const alignedEnd = Math.max(
		alignedStart + frameDuration,
		alignTimeToFrame({ time: endTime, fps }),
	);
	return clampClipRange({
		startTime: alignedStart,
		endTime: alignedEnd,
		totalDuration,
	});
}

export function TacticalClipsDrawer() {
	const editor = useEditor();
	const isOpen = useTacticsStore((state) => state.isClipsDrawerOpen);
	const setOpen = useTacticsStore((state) => state.setClipsDrawerOpen);
	const startClipPlaybackSession = useTacticsStore(
		(state) => state.startClipPlaybackSession,
	);
	const activeScene = useEditor((e) => e.scenes.getActiveScene());
	const fps = useEditor((e) => e.project.getActive().settings.fps);
	const totalDuration = useEditor((e) => e.timeline.getTotalDuration());
	const clips = activeScene.clips ?? [];
	const [isCreating, setIsCreating] = useState(false);
	const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
		null,
	);

	useEffect(() => {
		if (typeof document === "undefined") return;

		const syncPortalContainer = () => {
			const fullscreenElement = document.fullscreenElement;
			setPortalContainer(
				fullscreenElement instanceof HTMLElement ? fullscreenElement : null,
			);
		};

		syncPortalContainer();
		document.addEventListener("fullscreenchange", syncPortalContainer);
		return () => {
			document.removeEventListener("fullscreenchange", syncPortalContainer);
		};
	}, []);

	return (
		<Sheet
			modal={false}
			open={isOpen}
			onOpenChange={(open) => {
				setOpen(open);
				if (!open) setIsCreating(false);
			}}
		>
			<SheetContent
				side="right"
				portalContainer={portalContainer}
				overlayClassName="pointer-events-none bg-transparent"
				className="flex w-[360px] max-w-[calc(100vw-1.5rem)] flex-col gap-0 border-l border-white/10 bg-[#071108] p-0 text-white sm:max-w-[360px]"
			>
				<SheetHeader className="border-white/10 border-b px-5 py-4 text-left">
					<SheetTitle className="flex items-center gap-2 text-white">
						<Film className="size-4 text-white/70" />
						Clips
						<span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-normal text-white/70">
							{clips.length}
						</span>
					</SheetTitle>
					<SheetDescription className="hidden">
						Project clips for match analysis
					</SheetDescription>
				</SheetHeader>

				{isCreating ? (
					<CreateClipPanel
						fps={fps}
						getCurrentTime={() => editor.playback.getCurrentTime()}
						onCancel={() => setIsCreating(false)}
						onCreate={(clip) => {
							editor.scenes.addClip({ clip });
							setIsCreating(false);
						}}
						totalDuration={totalDuration}
					/>
				) : (
					<>
						<div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-24">
							{clips.length === 0 ? (
								<div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-white/15 bg-white/[0.03] px-6 text-center text-white/60">
									<Clock3 className="size-7" />
									<p className="text-sm">No clips yet</p>
								</div>
							) : (
								clips.map((clip) => (
									<ClipListItem
										clip={clip}
										fps={fps}
										key={clip.id}
										onDelete={() =>
											editor.scenes.removeClip({ clipId: clip.id })
										}
										onPlay={() => {
											const alignedStartTime = alignTimeToFrame({
												time: clip.startTime,
												fps,
											});
											const alignedEndTime = Math.max(
												alignedStartTime + getFrameDurationTicks(fps),
												alignTimeToFrame({
													time: clip.endTime,
													fps,
												}),
											);
											const tacticalPauseTimes = getClipTacticalPauseTimes({
												tracks: activeScene.tracks,
												clipStartTime: alignedStartTime,
												clipEndTime: alignedEndTime,
												fps,
											});
											startClipPlaybackSession({
												clipId: clip.id,
												startTime: alignedStartTime,
												endTime: alignedEndTime,
												tacticalPauseTime: tacticalPauseTimes[0] ?? null,
												hasPausedForTactical: false,
											});
											editor.playback.seek({ time: alignedStartTime });
											editor.playback.play();
										}}
									/>
								))
							)}
						</div>
						<div className="border-white/10 border-t bg-[#071108] p-4">
							<Button
								className="h-12 w-full rounded-full bg-white font-semibold text-black hover:bg-white/90"
								onClick={() => setIsCreating(true)}
							>
								<Plus className="size-4" />
								New clip
							</Button>
						</div>
					</>
				)}
			</SheetContent>
		</Sheet>
	);
}

function ClipListItem({
	clip,
	fps,
	onDelete,
	onPlay,
}: {
	clip: TacticalClip;
	fps: FrameRate;
	onDelete: () => void;
	onPlay: () => void;
}) {
	const duration = clip.endTime - clip.startTime;

	return (
		// biome-ignore lint/a11y/useSemanticElements: this card contains its own delete button, so it cannot be a native button without nesting controls.
		<div
			className="group cursor-pointer rounded-lg border border-white/5 bg-white/[0.06] p-3 transition hover:border-white/20 hover:bg-white/[0.1]"
			role="button"
			tabIndex={0}
			onClick={onPlay}
			onKeyDown={(event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				onPlay();
			}}
		>
			<div className="flex items-start gap-3">
				<div className="relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-emerald-900 via-lime-800 to-neutral-900">
					<Film className="size-5 text-white/70" />
					<span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[11px]">
						{formatClipTime(clip.startTime, fps)}
					</span>
				</div>
				<div className="min-w-0 flex-1">
					<div className="flex items-start justify-between gap-2">
						<div className="min-w-0">
							<p className="truncate font-medium text-sm">{clip.tag}</p>
							<p className="mt-1 font-mono text-[11px] text-white/55">
								{formatClipTime(clip.startTime, fps)} -{" "}
								{formatClipTime(clip.endTime, fps)}
							</p>
						</div>
						<Button
							size="icon"
							variant="ghost"
							className="size-7 shrink-0 text-white/50 opacity-0 hover:bg-white/10 hover:text-white group-hover:opacity-100"
							title="Delete clip"
							onClick={(event) => {
								event.preventDefault();
								event.stopPropagation();
								onDelete();
							}}
						>
							<Trash2 className="size-3.5" />
						</Button>
					</div>
					{clip.description ? (
						<p className="mt-2 line-clamp-2 text-xs text-white/65">
							{clip.description}
						</p>
					) : null}
					<div className="mt-3 inline-flex items-center rounded bg-white/10 px-2 py-1 text-[11px] text-white/70">
						{Math.round(duration / TICKS_PER_SECOND)}s
					</div>
				</div>
			</div>
		</div>
	);
}

function CreateClipPanel({
	fps,
	totalDuration,
	getCurrentTime,
	onCancel,
	onCreate,
}: {
	fps: FrameRate;
	totalDuration: number;
	getCurrentTime: () => number;
	onCancel: () => void;
	onCreate: (clip: TacticalClip) => void;
}) {
	const initialRange = useMemo(() => {
		const center = getCurrentTime();
		return alignClipRangeToFrames({
			startTime: center - CLIP_PRE_ROLL_TICKS,
			endTime: center + CLIP_POST_ROLL_TICKS,
			totalDuration,
			fps,
		});
	}, [fps, getCurrentTime, totalDuration]);
	const [selectedTag, setSelectedTag] = useState(CLIP_TAGS[0]);
	const [description, setDescription] = useState("");
	const [startTime, setStartTime] = useState(initialRange.startTime);
	const [endTime, setEndTime] = useState(initialRange.endTime);
	const safeDuration = Math.max(CLIP_MIN_DURATION_TICKS, totalDuration);
	const frameDuration = getFrameDurationTicks(fps);

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 pb-28">
				<section>
					<p className="mb-3 font-semibold text-[11px] uppercase text-white/75">
						Tags
					</p>
					<div className="flex flex-wrap gap-2">
						{CLIP_TAGS.map((tag) => (
							<button
								className={cn(
									"rounded-md border px-2.5 py-1.5 text-xs font-medium transition",
									selectedTag === tag
										? "border-cyan-200 bg-white text-black"
										: "border-white/10 bg-white/10 text-white hover:bg-white/15",
								)}
								key={tag}
								type="button"
								onClick={() => setSelectedTag(tag)}
							>
								{tag}
							</button>
						))}
					</div>
				</section>
				<section>
					<p className="mb-3 font-semibold text-[11px] uppercase text-white/75">
						Range
					</p>
					<div className="rounded-lg bg-white/[0.06] p-4">
						<div className="mb-4 flex items-center justify-between font-mono text-xs text-white/70">
							<span>{formatClipTime(startTime, fps)}</span>
							<span>{formatClipTime(endTime, fps)}</span>
						</div>
						<div className="space-y-4">
							<label className="block">
								<span className="mb-1 block text-[11px] text-white/50">
									Start
								</span>
								<input
									className="w-full accent-cyan-200"
									max={Math.max(0, endTime - CLIP_MIN_DURATION_TICKS)}
									min={0}
									step={frameDuration}
									type="range"
									value={startTime}
									onChange={(event) => {
										const next = alignClipRangeToFrames({
											startTime: Number(event.target.value),
											endTime,
											totalDuration,
											fps,
										});
										setStartTime(next.startTime);
										setEndTime(next.endTime);
									}}
								/>
							</label>
							<label className="block">
								<span className="mb-1 block text-[11px] text-white/50">
									End
								</span>
								<input
									className="w-full accent-cyan-200"
									max={safeDuration}
									min={startTime + CLIP_MIN_DURATION_TICKS}
									step={frameDuration}
									type="range"
									value={endTime}
									onChange={(event) => {
										const next = alignClipRangeToFrames({
											startTime,
											endTime: Number(event.target.value),
											totalDuration,
											fps,
										});
										setStartTime(next.startTime);
										setEndTime(next.endTime);
									}}
								/>
							</label>
						</div>
					</div>
				</section>
				<section>
					<p className="mb-3 font-semibold text-[11px] uppercase text-white/75">
						Description
					</p>
					<textarea
						className="min-h-24 w-full resize-none rounded-lg border border-white/10 bg-white/[0.06] p-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-cyan-200"
						placeholder="Optional notes..."
						value={description}
						onChange={(event) => setDescription(event.target.value)}
					/>
				</section>
			</div>
			<div className="mt-auto flex gap-3 border-white/10 border-t bg-[#071108] p-5">
				<Button
					variant="ghost"
					className="h-12 flex-1 rounded-md text-white hover:bg-white/10 hover:text-white"
					onClick={onCancel}
				>
					Cancel
				</Button>
				<Button
					className="h-12 flex-1 rounded-md bg-white font-semibold text-black hover:bg-white/90"
					onClick={() => {
						const alignedRange = alignClipRangeToFrames({
							startTime,
							endTime,
							totalDuration,
							fps,
						});
						onCreate({
							id: generateUUID(),
							tag: selectedTag,
							description: description.trim() || undefined,
							startTime: alignedRange.startTime,
							endTime: alignedRange.endTime,
							createdAt: Date.now(),
						});
					}}
				>
					Create clip
				</Button>
			</div>
		</div>
	);
}
