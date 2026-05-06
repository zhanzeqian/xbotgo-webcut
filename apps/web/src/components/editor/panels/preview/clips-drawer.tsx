"use client";

import { useEffect, useMemo, useState, type PointerEvent } from "react";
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
import type { TacticalClip, TacticalEvent } from "@/lib/timeline";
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
import {
	ChevronLeft,
	CircleDot,
	Clock3,
	Film,
	ListFilter,
	MapPin,
	Pencil,
	Plus,
	Trash2,
	Video,
} from "lucide-react";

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

const EVENT_TAGS = [
	"Goal",
	"Corner",
	"Free kick",
	"Goal kick",
	"Penalty kick",
	"Shot",
	"Kickoff",
	"Throw-in",
	"Foul",
];

type EventFilter = "all" | "goals" | "shots";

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
				onInteractOutside={(event) => event.preventDefault()}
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
											const pauseTargets = [
												...new Set([
													...tacticalPauseTimes.filter(
														(time) => time >= alignedStartTime,
													),
													alignedEndTime,
												]),
											].sort((a, b) => a - b);
											startClipPlaybackSession({
												clipId: clip.id,
												startTime: alignedStartTime,
												endTime: alignedEndTime,
												pauseTargets,
												nextPauseIndex: 0,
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

export function TacticalEventsDrawer() {
	const editor = useEditor();
	const isOpen = useTacticsStore((state) => state.isEventsDrawerOpen);
	const setOpen = useTacticsStore((state) => state.setEventsDrawerOpen);
	const activeScene = useEditor((e) => e.scenes.getActiveScene());
	const fps = useEditor((e) => e.project.getActive().settings.fps);
	const totalDuration = useEditor((e) => e.timeline.getTotalDuration());
	const events = activeScene.events ?? [];
	const [isCreating, setIsCreating] = useState(false);
	const [filter, setFilter] = useState<EventFilter>("all");
	const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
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

	const filteredEvents = useMemo(() => {
		if (filter === "goals") {
			return events.filter((event) => event.tag === "Goal");
		}
		if (filter === "shots") {
			return events.filter((event) => event.tag === "Shot");
		}
		return events;
	}, [events, filter]);
	const selectedEvent =
		selectedEventId == null
			? null
			: (events.find((event) => event.id === selectedEventId) ?? null);

	return (
		<Sheet
			modal={false}
			open={isOpen}
			onOpenChange={(open) => {
				setOpen(open);
				if (!open) {
					setIsCreating(false);
					setSelectedEventId(null);
				}
			}}
		>
			<SheetContent
				side="right"
				portalContainer={portalContainer}
				overlayClassName="pointer-events-none bg-transparent"
				className="flex w-[360px] max-w-[calc(100vw-1.5rem)] flex-col gap-0 border-l border-white/10 bg-[#071108] p-0 text-white sm:max-w-[360px]"
				onInteractOutside={(event) => event.preventDefault()}
			>
				<SheetHeader className="border-white/10 border-b px-5 py-4 text-left">
					<SheetTitle className="flex items-center gap-2 text-white">
						{selectedEvent ? (
							<Button
								size="icon"
								variant="ghost"
								className="size-7 text-white/70 hover:bg-white/10 hover:text-white"
								onClick={() => setSelectedEventId(null)}
							>
								<ChevronLeft className="size-4" />
							</Button>
						) : (
							<CircleDot className="size-4 text-white/70" />
						)}
						Events
						{!selectedEvent ? (
							<span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-normal text-white/70">
								{events.length}
							</span>
						) : null}
					</SheetTitle>
					<SheetDescription className="hidden">
						Match events for tactical analysis
					</SheetDescription>
				</SheetHeader>

				{selectedEvent ? (
					<EventDetailPanel
						event={selectedEvent}
						fps={fps}
						onCreateClip={() => {
							const range = alignClipRangeToFrames({
								startTime: selectedEvent.time - CLIP_PRE_ROLL_TICKS,
								endTime: selectedEvent.time + CLIP_POST_ROLL_TICKS,
								totalDuration,
								fps,
							});
							editor.scenes.addClip({
								clip: {
									id: generateUUID(),
									tag: selectedEvent.tag,
									startTime: range.startTime,
									endTime: range.endTime,
									createdAt: Date.now(),
								},
							});
						}}
						onDelete={() => {
							editor.scenes.removeEvent({ eventId: selectedEvent.id });
							setSelectedEventId(null);
						}}
						onUpdate={(updates) =>
							editor.scenes.updateEvent({
								eventId: selectedEvent.id,
								updates,
							})
						}
					/>
				) : isCreating ? (
					<CreateEventPanel
						fps={fps}
						getCurrentTime={() => editor.playback.getCurrentTime()}
						onCancel={() => setIsCreating(false)}
						onCreate={(event) => {
							editor.scenes.addEvent({ event });
							editor.playback.seek({ time: event.time });
							setIsCreating(false);
						}}
						onSeek={(time) => editor.playback.seek({ time })}
						totalDuration={totalDuration}
					/>
				) : (
					<>
						<div className="border-white/10 border-b px-4 py-3">
							<div className="flex items-center justify-between gap-3">
								<div className="flex gap-1.5">
									{[
										{ label: "All", value: "all" },
										{ label: "Goals", value: "goals" },
										{ label: "Shots", value: "shots" },
									].map((item) => (
										<button
											className={cn(
												"rounded-md px-2.5 py-1.5 text-xs font-medium transition",
												filter === item.value
													? "bg-white/[0.18] text-white"
													: "bg-white/[0.08] text-white/70 hover:bg-white/[0.12] hover:text-white",
											)}
											key={item.value}
											type="button"
											onClick={() => setFilter(item.value as EventFilter)}
										>
											{item.label}
										</button>
									))}
								</div>
								<div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80">
									Filters
									<ListFilter className="size-3.5" />
								</div>
							</div>
						</div>
						<div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-24">
							{filteredEvents.length === 0 ? (
								<div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-white/15 bg-white/[0.03] px-6 text-center text-white/60">
									<CircleDot className="size-7" />
									<p className="text-sm">No events yet</p>
								</div>
							) : (
								filteredEvents.map((event) => (
									<EventListItem
										event={event}
										fps={fps}
										key={event.id}
										onDelete={() =>
											editor.scenes.removeEvent({ eventId: event.id })
										}
										onOpenDetails={() => setSelectedEventId(event.id)}
										onJump={() => editor.playback.seek({ time: event.time })}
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
								New event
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

function EventListItem({
	event,
	fps,
	onDelete,
	onOpenDetails,
	onJump,
}: {
	event: TacticalEvent;
	fps: FrameRate;
	onDelete: () => void;
	onOpenDetails: () => void;
	onJump: () => void;
}) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: this card contains its own delete button, so it cannot be a native button without nesting controls.
		<div
			className="group cursor-pointer rounded-lg border border-white/5 bg-white/[0.06] p-3 transition hover:border-white/20 hover:bg-white/[0.1]"
			role="button"
			tabIndex={0}
			onClick={onJump}
			onKeyDown={(keyboardEvent) => {
				if (keyboardEvent.key !== "Enter" && keyboardEvent.key !== " ") return;
				keyboardEvent.preventDefault();
				onJump();
			}}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<p className="font-mono text-[11px] font-semibold text-white/55">
						{formatClipTime(event.time, fps)}
					</p>
					<div className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-sm font-semibold text-white">
						{event.tag === "Goal" ? <CircleDot className="size-3.5" /> : null}
						{event.tag}
					</div>
				</div>
				<div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
					<Button
						size="icon"
						variant="ghost"
						className="size-7 text-white/50 hover:bg-white/10 hover:text-white"
						title="Event details"
						onClick={(clickEvent) => {
							clickEvent.preventDefault();
							clickEvent.stopPropagation();
							onOpenDetails();
						}}
					>
						<Pencil className="size-3.5" />
					</Button>
					<Button
						size="icon"
						variant="ghost"
						className="size-7 text-white/50 hover:bg-white/10 hover:text-white"
						title="Delete event"
						onClick={(clickEvent) => {
							clickEvent.preventDefault();
							clickEvent.stopPropagation();
							onDelete();
						}}
					>
						<Trash2 className="size-3.5" />
					</Button>
				</div>
			</div>
		</div>
	);
}

function EventDetailPanel({
	event,
	fps,
	onCreateClip,
	onDelete,
	onUpdate,
}: {
	event: TacticalEvent;
	fps: FrameRate;
	onCreateClip: () => void;
	onDelete: () => void;
	onUpdate: (
		updates: Partial<Pick<TacticalEvent, "tag" | "location">>,
	) => void;
}) {
	const minute = Math.max(0, Math.floor(event.time / TICKS_PER_SECOND));

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="min-h-0 flex-1 overflow-y-auto p-6 pb-28">
				<div className="mb-7 flex items-center justify-between">
					<div className="flex items-center gap-3">
						<div className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-bold text-black">
							YD
						</div>
						<div>
							<p className="text-[11px] font-semibold text-white/45">Edited by</p>
							<p className="text-sm font-semibold text-white">Yuchao Dong</p>
						</div>
					</div>
					<Button
						variant="ghost"
						className="h-9 rounded-md bg-white/10 px-3 text-white hover:bg-white/15 hover:text-white"
					>
						Stats
					</Button>
				</div>

				<div className="mb-7 flex justify-center">
					<select
						className="h-9 rounded-md border border-white/10 bg-white/10 px-3 text-sm font-semibold text-white outline-none"
						value={event.tag}
						onChange={(selectEvent) =>
							onUpdate({ tag: selectEvent.target.value })
						}
					>
						{EVENT_TAGS.map((tag) => (
							<option className="bg-[#071108] text-white" key={tag} value={tag}>
								{tag}
							</option>
						))}
					</select>
				</div>

				<div className="mb-7 grid grid-cols-[1fr_auto_1fr] items-center gap-5">
					<div className="text-right">
						<p className="font-mono text-lg font-semibold text-white">
							{formatClipTime(event.time, fps)}
						</p>
						<p className="mt-1 text-[11px] font-semibold text-white/55">
							1ST PERIOD · {minute}'
						</p>
					</div>
					<div className="flex size-16 items-center justify-center rounded-full border border-white/20 bg-white/[0.08] text-white/40">
						<CircleDot className="size-7" />
					</div>
					<div>
						<div className="flex size-9 items-center justify-center rounded-full bg-white text-xs font-bold text-black">
							OPP
						</div>
						<p className="mt-2 text-[11px] font-semibold text-white/55">OPP</p>
					</div>
				</div>

				<div className="mb-5 text-center text-sm font-semibold text-white">
					Who did it?
				</div>

				<section className="rounded-xl bg-white/[0.08] p-4">
					<div className="mb-4 flex items-center justify-between text-sm">
						<div className="flex items-center gap-2 font-semibold text-white">
							<MapPin className="size-4" />
							Location
						</div>
						<span className="text-white/55">Click to place</span>
					</div>
					<SoccerFieldLocationPicker
						location={event.location}
						onChange={(location) => onUpdate({ location })}
					/>
				</section>
			</div>

			<div className="mt-auto flex justify-center gap-8 border-white/10 border-t bg-[#071108] p-5">
				<div className="text-center">
					<Button
						size="icon"
						variant="ghost"
						className="size-11 rounded-full bg-white/10 text-white hover:bg-white/15 hover:text-white"
						onClick={onCreateClip}
					>
						<Video className="size-4" />
					</Button>
					<p className="mt-2 text-[11px] text-white/65">Create clip</p>
				</div>
				<div className="text-center">
					<Button
						size="icon"
						variant="ghost"
						className="size-11 rounded-full bg-white/10 text-white hover:bg-white/15 hover:text-white"
						onClick={onDelete}
					>
						<Trash2 className="size-4" />
					</Button>
					<p className="mt-2 text-[11px] text-white/65">Delete event</p>
				</div>
			</div>
		</div>
	);
}

function SoccerFieldLocationPicker({
	location,
	onChange,
}: {
	location?: TacticalEvent["location"];
	onChange: (location: { x: number; y: number }) => void;
}) {
	const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();
		onChange({
			x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
			y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
		});
	};

	return (
		<button
			aria-label="Set event location"
			className="relative block aspect-[1.55] w-full overflow-hidden rounded-lg border-2 border-white/85 bg-[#172016]"
			type="button"
			onPointerDown={handlePointerDown}
		>
			<div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/85" />
			<div className="absolute top-1/2 left-1/2 aspect-square w-[17%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/85" />
			<div className="absolute top-1/2 left-[16%] h-[58%] w-[15%] -translate-y-1/2 rounded-r-lg border-2 border-l-0 border-white/85" />
			<div className="absolute top-1/2 right-[16%] h-[58%] w-[15%] -translate-y-1/2 rounded-l-lg border-2 border-r-0 border-white/85" />
			<div className="absolute top-1/2 left-[16%] aspect-square w-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/85" />
			<div className="absolute top-1/2 right-[16%] aspect-square w-[7%] translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/85" />
			{location ? (
				<span
					className="absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-emerald-300 shadow-[0_0_0_3px_rgba(0,0,0,0.35)]"
					style={{
						left: `${location.x * 100}%`,
						top: `${location.y * 100}%`,
					}}
				/>
			) : null}
		</button>
	);
}

function CreateEventPanel({
	fps,
	totalDuration,
	getCurrentTime,
	onCancel,
	onCreate,
	onSeek,
}: {
	fps: FrameRate;
	totalDuration: number;
	getCurrentTime: () => number;
	onCancel: () => void;
	onCreate: (event: TacticalEvent) => void;
	onSeek: (time: number) => void;
}) {
	const initialTime = useMemo(
		() =>
			alignTimeToFrame({
				time: Math.max(0, Math.min(getCurrentTime(), totalDuration)),
				fps,
			}),
		[fps, getCurrentTime, totalDuration],
	);
	const [selectedTag, setSelectedTag] = useState(EVENT_TAGS[0]);
	const [eventTime, setEventTime] = useState(initialTime);

	useEffect(() => {
		const handlePlaybackSeek = (event: Event) => {
			const nextTime = (event as CustomEvent<{ time: number }>).detail.time;
			setEventTime(
				alignTimeToFrame({
					time: Math.max(0, Math.min(nextTime, Math.max(0, totalDuration))),
					fps,
				}),
			);
		};

		window.addEventListener("playback-seek", handlePlaybackSeek);
		return () => {
			window.removeEventListener("playback-seek", handlePlaybackSeek);
		};
	}, [fps, totalDuration]);

	const seekToEventTime = (time: number) => {
		const alignedTime = alignTimeToFrame({
			time: Math.max(0, Math.min(time, Math.max(0, totalDuration))),
			fps,
		});
		setEventTime(alignedTime);
		onSeek(alignedTime);
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 pb-28">
				<section className="text-center">
					<p className="mb-4 text-base font-semibold text-white">
						What happened?
					</p>
					<div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full bg-white text-black">
						<CircleDot className="size-5" />
					</div>
					<div className="flex flex-wrap justify-center gap-2">
						{EVENT_TAGS.map((tag) => (
							<button
								className={cn(
									"rounded-md px-2.5 py-2 text-xs font-semibold transition",
									selectedTag === tag
										? "bg-white text-black"
										: "bg-white/10 text-white/70 hover:bg-white/15 hover:text-white",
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
					<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg bg-white/[0.06] p-4">
						<Button
							variant="ghost"
							className="h-10 rounded-md text-white/75 hover:bg-white/10 hover:text-white"
							onClick={() => seekToEventTime(eventTime - TICKS_PER_SECOND)}
						>
							-1 sec
						</Button>
						<div className="min-w-16 text-center font-mono text-sm font-semibold text-white/80">
							{formatClipTime(eventTime, fps)}
						</div>
						<Button
							variant="ghost"
							className="h-10 rounded-md text-white/75 hover:bg-white/10 hover:text-white"
							onClick={() => seekToEventTime(eventTime + TICKS_PER_SECOND)}
						>
							+1 sec
						</Button>
					</div>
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
						onCreate({
							id: generateUUID(),
							tag: selectedTag,
							time: eventTime,
							createdAt: Date.now(),
						});
					}}
				>
					Create event
				</Button>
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

	useEffect(() => {
		const handlePlaybackSeek = (event: Event) => {
			const center = (event as CustomEvent<{ time: number }>).detail.time;
			const next = alignClipRangeToFrames({
				startTime: center - CLIP_PRE_ROLL_TICKS,
				endTime: center + CLIP_POST_ROLL_TICKS,
				totalDuration,
				fps,
			});
			setStartTime(next.startTime);
			setEndTime(next.endTime);
		};

		window.addEventListener("playback-seek", handlePlaybackSeek);
		return () => {
			window.removeEventListener("playback-seek", handlePlaybackSeek);
		};
	}, [fps, totalDuration]);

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
