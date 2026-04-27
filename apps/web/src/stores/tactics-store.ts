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
	tacticalPauseTime: number | null;
	hasPausedForTactical: boolean;
}

interface TacticsStore {
	isAnalysisMode: boolean;
	isClipsDrawerOpen: boolean;
	activeTool: TacticalTool;
	color: string;
	clipPlaybackSession: ClipPlaybackSession | null;
	setAnalysisMode: (enabled: boolean) => void;
	setClipsDrawerOpen: (enabled: boolean) => void;
	toggleAnalysisMode: () => void;
	setActiveTool: (tool: TacticalTool) => void;
	setColor: (color: string) => void;
	startClipPlaybackSession: (session: ClipPlaybackSession) => void;
	consumeClipTacticalPause: () => void;
	clearClipPlaybackSession: () => void;
}

export const useTacticsStore = create<TacticsStore>()((set) => ({
	isAnalysisMode: false,
	isClipsDrawerOpen: false,
	activeTool: "select",
	color: "#48a8ff",
	clipPlaybackSession: null,
	setAnalysisMode: (enabled) => set({ isAnalysisMode: enabled }),
	setClipsDrawerOpen: (enabled) => set({ isClipsDrawerOpen: enabled }),
	toggleAnalysisMode: () =>
		set((state) => ({ isAnalysisMode: !state.isAnalysisMode })),
	setActiveTool: (tool) => set({ activeTool: tool }),
	setColor: (color) => set({ color }),
	startClipPlaybackSession: (session) => set({ clipPlaybackSession: session }),
	consumeClipTacticalPause: () =>
		set((state) => ({
			clipPlaybackSession: state.clipPlaybackSession
				? {
						...state.clipPlaybackSession,
						hasPausedForTactical: true,
					}
				: null,
		})),
	clearClipPlaybackSession: () => set({ clipPlaybackSession: null }),
}));
