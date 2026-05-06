import { create } from "zustand";

export type TacticalTool =
	| "select"
	| "arrow"
	| "freehand"
	| "magnifier"
	| "spotlight";

export interface ClipPlaybackSession {
	clipId: string;
	startTime: number;
	endTime: number;
	pauseTargets: number[];
	nextPauseIndex: number;
}

interface TacticsStore {
	isAnalysisMode: boolean;
	isClipsDrawerOpen: boolean;
	isEventsDrawerOpen: boolean;
	activeTool: TacticalTool;
	color: string;
	clipPlaybackSession: ClipPlaybackSession | null;
	setAnalysisMode: (enabled: boolean) => void;
	setClipsDrawerOpen: (enabled: boolean) => void;
	setEventsDrawerOpen: (enabled: boolean) => void;
	toggleAnalysisMode: () => void;
	setActiveTool: (tool: TacticalTool) => void;
	setColor: (color: string) => void;
	startClipPlaybackSession: (session: ClipPlaybackSession) => void;
	consumeClipPauseTarget: () => void;
	clearClipPlaybackSession: () => void;
}

export const useTacticsStore = create<TacticsStore>()((set) => ({
	isAnalysisMode: false,
	isClipsDrawerOpen: false,
	isEventsDrawerOpen: false,
	activeTool: "select",
	color: "#48a8ff",
	clipPlaybackSession: null,
	setAnalysisMode: (enabled) =>
		set({
			isAnalysisMode: enabled,
			...(enabled
				? {}
				: { isClipsDrawerOpen: false, isEventsDrawerOpen: false }),
		}),
	setClipsDrawerOpen: (enabled) =>
		set({
			isClipsDrawerOpen: enabled,
			...(enabled ? { isEventsDrawerOpen: false } : {}),
		}),
	setEventsDrawerOpen: (enabled) =>
		set({
			isEventsDrawerOpen: enabled,
			...(enabled ? { isClipsDrawerOpen: false } : {}),
		}),
	toggleAnalysisMode: () =>
		set((state) => ({
			isAnalysisMode: !state.isAnalysisMode,
			...(!state.isAnalysisMode
				? {}
				: { isClipsDrawerOpen: false, isEventsDrawerOpen: false }),
		})),
	setActiveTool: (tool) => set({ activeTool: tool }),
	setColor: (color) => set({ color }),
	startClipPlaybackSession: (session) => set({ clipPlaybackSession: session }),
	consumeClipPauseTarget: () =>
		set((state) => ({
			clipPlaybackSession: state.clipPlaybackSession
				? {
						...state.clipPlaybackSession,
						nextPauseIndex: state.clipPlaybackSession.nextPauseIndex + 1,
					}
				: null,
		})),
	clearClipPlaybackSession: () => set({ clipPlaybackSession: null }),
}));
