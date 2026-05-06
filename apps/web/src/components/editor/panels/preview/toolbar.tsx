"use client";

import { useState, useEffect } from "react";
import { useEditor } from "@/hooks/use-editor";
import { formatTimecode } from "opencut-wasm";
import { invokeAction } from "@/lib/actions";
import { EditableTimecode } from "@/components/editable-timecode";
import { Button } from "@/components/ui/button";
import { TICKS_PER_SECOND } from "@/lib/wasm";
import {
	FullScreenIcon,
	GridTableIcon,
	PauseIcon,
	PlayIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { getGuideById } from "@/lib/guides";
import { Separator } from "@/components/ui/separator";
import {
	Select,
	SelectTrigger,
	SelectContent,
	SelectItem,
	SelectSeparator,
} from "@/components/ui/select";
import { PREVIEW_ZOOM_PRESETS } from "@/lib/preview/constants";
import { usePreviewViewport } from "./preview-viewport";
import { GridPopover } from "./guide-popover";
import { usePreviewStore } from "@/stores/preview-store";
import { CircleDot, Clapperboard, Target } from "lucide-react";

export function PreviewToolbar({
	fullscreenDrawerInset,
	isTacticalMode,
	onToggleTacticalMode,
	onOpenClips,
	onOpenEvents,
	onToggleFullscreen,
}: {
	fullscreenDrawerInset: number;
	isTacticalMode: boolean;
	onToggleTacticalMode: () => void;
	onOpenClips: () => void;
	onOpenEvents: () => void;
	onToggleFullscreen: () => void;
}) {
	const activeGuide = usePreviewStore((state) => state.activeGuide);
	const activeGuideDefinition = getGuideById(activeGuide);

	return (
		<div
			className="grid grid-cols-[1fr_auto_1fr] items-center px-5 pt-5 pb-3 transition-[padding] duration-200"
			style={{
				paddingRight:
					fullscreenDrawerInset > 0
						? `${fullscreenDrawerInset + 20}px`
						: undefined,
			}}
		>
			<TimecodeDisplay />
			<PlayPauseButton />
			<div className="justify-self-end flex items-center gap-2.5">
				<Button
					variant={isTacticalMode ? "secondary" : "default"}
					className="rounded-md"
					onClick={onToggleTacticalMode}
				>
					<Target className="size-4" />
					{isTacticalMode ? "Exit tactical analysis" : "Tactical analysis"}
				</Button>
				{isTacticalMode && (
					<>
						<Button
							variant="outline"
							className="rounded-md"
							onClick={onOpenClips}
						>
							<Clapperboard className="size-4" />
							Clips
						</Button>
						<Button
							variant="outline"
							className="rounded-md"
							onClick={onOpenEvents}
						>
							<CircleDot className="size-4" />
							Events
						</Button>
					</>
				)}
				<Separator orientation="vertical" className="h-4" />
				<ZoomSelect />
				<Separator orientation="vertical" className="h-4" />
				<GridPopover>
					<Button
						variant={activeGuideDefinition ? "secondary" : "text"}
						size="icon"
					>
						{activeGuideDefinition ? (
							activeGuideDefinition.renderTriggerIcon()
						) : (
							<HugeiconsIcon icon={GridTableIcon} />
						)}
					</Button>
				</GridPopover>
				<Button variant="text" onClick={onToggleFullscreen}>
					<HugeiconsIcon icon={FullScreenIcon} />
				</Button>
			</div>
		</div>
	);
}

function TimecodeDisplay() {
	const editor = useEditor();
	const totalDuration = useEditor((e) => e.timeline.getTotalDuration());
	const fps = useEditor((e) => e.project.getActive().settings.fps);
	const [currentTime, setCurrentTime] = useState(() =>
		editor.playback.getCurrentTime(),
	);

	useEffect(() => {
		const handler = (e: Event) =>
			setCurrentTime((e as CustomEvent<{ time: number }>).detail.time);
		window.addEventListener("playback-update", handler);
		window.addEventListener("playback-seek", handler);
		return () => {
			window.removeEventListener("playback-update", handler);
			window.removeEventListener("playback-seek", handler);
		};
	}, []);

	const rounded = Math.round(totalDuration);
	const totalDurationTicks =
		Number.isInteger(totalDuration) || Math.abs(totalDuration - rounded) < 1e-6
			? rounded
			: totalDuration >= TICKS_PER_SECOND * 10
				? rounded
				: Math.round(totalDuration * TICKS_PER_SECOND);

	return (
		<div className="flex items-center">
			<EditableTimecode
				time={currentTime}
				duration={totalDurationTicks}
				format="HH:MM:SS:FF"
				fps={fps}
				onTimeChange={({ time }) => editor.playback.seek({ time })}
				className="text-center"
			/>
			<span className="text-muted-foreground px-2 font-mono text-xs">/</span>
			<span className="text-muted-foreground font-mono text-xs">
				{formatTimecode({
					time: totalDurationTicks,
					format: "HH:MM:SS:FF",
					rate: fps,
				})}
			</span>
		</div>
	);
}

function ZoomSelect() {
	const { isAtFit, zoomPercent, fitToScreen, setViewportPercent } =
		usePreviewViewport();

	const displayLabel = isAtFit ? "Fit" : `${zoomPercent}%`;

	const onValueChange = (value: string) => {
		if (value === "fit") {
			fitToScreen();
		} else {
			setViewportPercent({ percent: Number(value) });
		}
	};

	return (
		<Select
			value={isAtFit ? "fit" : String(zoomPercent)}
			onValueChange={onValueChange}
		>
			<SelectTrigger className="tabular-nums">{displayLabel}</SelectTrigger>
			<SelectContent>
				<SelectItem value="fit">Fit</SelectItem>
				<SelectSeparator />
				{PREVIEW_ZOOM_PRESETS.map((preset) => (
					<SelectItem key={preset} value={String(preset)}>
						{preset}%
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

function PlayPauseButton() {
	const isPlaying = useEditor((e) => e.playback.getIsPlaying());

	return (
		<Button
			variant="text"
			size="icon"
			onClick={() => invokeAction("toggle-play")}
		>
			<HugeiconsIcon icon={isPlaying ? PauseIcon : PlayIcon} />
		</Button>
	);
}
