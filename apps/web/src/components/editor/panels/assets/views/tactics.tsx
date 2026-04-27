"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PanelView } from "@/components/editor/panels/assets/views/base-panel";
import { DraggableItem } from "@/components/editor/panels/assets/draggable-item";
import { useEditor } from "@/hooks/use-editor";
import { buildGraphicPreviewUrl } from "@/lib/graphics";
import { TACTICAL_ZOOM_EFFECT } from "@/lib/effects";
import type { ParamValues } from "@/lib/params";
import {
	buildElementFromMedia,
	buildEffectElement,
	buildGraphicElement,
	buildTextElement,
} from "@/lib/timeline/element-utils";
import { DEFAULT_NEW_ELEMENT_DURATION } from "@/lib/timeline/creation";

type TacticalGraphicPreset = {
	id: string;
	name: string;
	definitionId: string;
	params: ParamValues;
};

const TACTICAL_DURATION = DEFAULT_NEW_ELEMENT_DURATION;

const TACTICAL_GRAPHICS: TacticalGraphicPreset[] = [
	{
		id: "tactical-arrow-yellow",
		name: "Run / pass arrow",
		definitionId: "tactical-arrow",
		params: {
			color: "#f8d34a",
			strokeWidth: 18,
			headSize: 58,
		},
	},
	{
		id: "tactical-circle-red",
		name: "Player circle",
		definitionId: "ellipse",
		params: {
			fill: "rgba(0,0,0,0)",
			stroke: "#ff4d4f",
			strokeWidth: 18,
			strokeAlign: "inside",
		},
	},
	{
		id: "tactical-zone-cyan",
		name: "Coverage zone",
		definitionId: "tactical-zone",
		params: {
			fill: "#2dd4bf",
			stroke: "#ffffff",
			strokeWidth: 10,
			opacity: 0.32,
		},
	},
	{
		id: "tactical-box-white",
		name: "Key area box",
		definitionId: "rectangle",
		params: {
			fill: "rgba(0,0,0,0)",
			stroke: "#ffffff",
			strokeWidth: 14,
			strokeAlign: "inside",
			cornerRadius: 6,
		},
	},
];

export function TacticsView() {
	const editor = useEditor();

	const addGraphic = useCallback(
		({
			preset,
			currentTime,
		}: {
			preset: TacticalGraphicPreset;
			currentTime: number;
		}) => {
			editor.timeline.insertElement({
				placement: { mode: "auto", trackType: "graphic" },
				element: buildGraphicElement({
					definitionId: preset.definitionId,
					name: preset.name,
					startTime: currentTime,
					params: preset.params,
				}),
			});
		},
		[editor],
	);

	const addTacticalText = useCallback(() => {
		const currentTime = editor.playback.getCurrentTime();
		editor.timeline.insertElement({
			placement: { mode: "auto", trackType: "text" },
			element: buildTextElement({
				raw: {
					name: "Coach note",
					content: "Key point",
					duration: TACTICAL_DURATION,
					fontSize: 72,
					color: "#ffffff",
					background: {
						enabled: true,
						color: "rgba(0,0,0,0.55)",
						cornerRadius: 14,
						paddingX: 28,
						paddingY: 16,
					},
				},
				startTime: currentTime,
			}),
		});
	}, [editor]);

	const addTacticalZoom = useCallback(() => {
		const currentTime = editor.playback.getCurrentTime();
		editor.timeline.insertElement({
			placement: { mode: "auto", trackType: "effect" },
			element: buildEffectElement({
				effectType: TACTICAL_ZOOM_EFFECT,
				startTime: currentTime,
				duration: TACTICAL_DURATION,
			}),
		});
	}, [editor]);

	const addFreezeFrame = useCallback(async () => {
		const activeProject = editor.project.getActiveOrNull();
		if (!activeProject) return;

		const snapshot = await editor.renderer.createSnapshotImage();
		if (!snapshot.success) {
			toast.error("Could not create freeze frame", {
				description: snapshot.error,
			});
			return;
		}

		const file = new File([snapshot.blob], snapshot.filename, {
			type: snapshot.blob.type || "image/png",
			lastModified: Date.now(),
		});
		const mediaAsset = await editor.media.addMediaAsset({
			projectId: activeProject.metadata.id,
			asset: {
				name: `Freeze frame ${snapshot.filename}`,
				type: "image",
				file,
				url: URL.createObjectURL(file),
				width: activeProject.settings.canvasSize.width,
				height: activeProject.settings.canvasSize.height,
				duration: TACTICAL_DURATION,
				thumbnailUrl: URL.createObjectURL(snapshot.blob),
			},
		});

		if (!mediaAsset) return;

		editor.timeline.insertElement({
			placement: { mode: "auto", trackType: "video" },
			element: buildElementFromMedia({
				mediaId: mediaAsset.id,
				mediaType: "image",
				name: "Freeze frame",
				duration: TACTICAL_DURATION,
				startTime: editor.playback.getCurrentTime(),
			}),
		});
	}, [editor]);

	return (
		<PanelView title="Sports tactics" contentClassName="space-y-4 pb-4">
			<section className="space-y-2">
				<div>
					<h3 className="text-foreground text-sm font-medium">Draw the play</h3>
					<p className="text-muted-foreground text-xs">
						Drag tactical marks onto the timeline or click + to add at the
						playhead.
					</p>
				</div>
				<div className="grid grid-cols-2 gap-2">
					{TACTICAL_GRAPHICS.map((preset) => (
						<TacticalGraphicItem
							key={preset.id}
							preset={preset}
							onAdd={addGraphic}
						/>
					))}
				</div>
			</section>

			<section className="space-y-2">
				<div>
					<h3 className="text-foreground text-sm font-medium">
						Review moments
					</h3>
					<p className="text-muted-foreground text-xs">
						Freeze the current frame, add coach notes, or create a zoom-in
						inset.
					</p>
				</div>
				<div className="grid gap-2">
					<Button
						className="justify-start rounded-md"
						variant="secondary"
						onClick={addFreezeFrame}
					>
						Freeze current frame
					</Button>
					<Button
						className="justify-start rounded-md"
						variant="outline"
						onClick={addTacticalZoom}
					>
						Add tactical zoom inset
					</Button>
					<Button
						className="justify-start rounded-md"
						variant="outline"
						onClick={addTacticalText}
					>
						Add coach note
					</Button>
				</div>
			</section>
		</PanelView>
	);
}

function TacticalGraphicItem({
	preset,
	onAdd,
}: {
	preset: TacticalGraphicPreset;
	onAdd: ({
		preset,
		currentTime,
	}: {
		preset: TacticalGraphicPreset;
		currentTime: number;
	}) => void;
}) {
	const previewUrl = buildGraphicPreviewUrl({
		definitionId: preset.definitionId,
		params: preset.params,
	});
	const preview = (
		<div
			aria-hidden="true"
			className="size-full bg-contain bg-center bg-no-repeat p-2"
			style={{ backgroundImage: `url(${previewUrl})` }}
		/>
	);

	return (
		<DraggableItem
			name={preset.name}
			preview={preview}
			dragData={{
				id: preset.id,
				name: preset.name,
				type: "graphic",
				definitionId: preset.definitionId,
				params: preset.params,
			}}
			onAddToTimeline={({ currentTime }) => onAdd({ preset, currentTime })}
			aspectRatio={1}
			isRounded
			variant="card"
			containerClassName="w-full"
		/>
	);
}
