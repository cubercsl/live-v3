import { useState, useEffect } from "react";
import type { ComponentRectangle, TeamViewPosition } from "@shared/api";
import { expandDots, teamViewPositions } from "../../../common/visualConfig";
import { BACKEND_ROOT } from "../config";

const widgetIds: Record<TeamViewPosition, keyof typeof teamViewPositions> = {
    SINGLE: "teamViewSingle",
    PVP_TOP: "teamViewPvpTop",
    PVP_BOTTOM: "teamViewPvpBottom",
    TOP_LEFT: "teamViewTopLeft",
    TOP_RIGHT: "teamViewTopRight",
    BOTTOM_LEFT: "teamViewBottomLeft",
    BOTTOM_RIGHT: "teamViewBottomRight",
};
export type Slot = (typeof teamViewPositions)[keyof typeof teamViewPositions];
type Positions = Partial<Record<keyof typeof teamViewPositions, Partial<Slot>>>;

export const useTeamViewSlot = (position: TeamViewPosition) => {
    const [positions, setPositions] = useState<Positions>({});
    const [error, setError] = useState("");
    useEffect(() => {
        const abort = new AbortController();
        const load = async () => {
            const response = await fetch(
                BACKEND_ROOT + "/api/overlay/visualConfig.json",
                { signal: abort.signal },
            );
            if (!response.ok) throw new Error(response.statusText);
            const config: { WIDGET_POSITIONS?: Positions } = expandDots(
                await response.json(),
            );
            setPositions(config.WIDGET_POSITIONS ?? {});
        };
        load().catch((e) => {
            if (!abort.signal.aborted)
                setError("Using default canvas dimensions. " + e);
        });
        return () => abort.abort();
    }, []);

    const widget = widgetIds[position];
    return {
        slot: { ...teamViewPositions[widget], ...positions[widget] } as Slot,
        error,
    };
};

export const programRectangle = (
    r: ComponentRectangle,
    slot: Slot,
): ComponentRectangle => ({
    x: slot.positionX + (r.x * slot.sizeX) / 100,
    y: slot.positionY + (r.y * slot.sizeY) / 100,
    width: (r.width * slot.sizeX) / 100,
    height: (r.height * slot.sizeY) / 100,
});

export const toPercent = (
    field: keyof ComponentRectangle,
    pixels: number,
    slot: Slot,
) => {
    const origin =
        field === "x" ? slot.positionX : field === "y" ? slot.positionY : 0;
    const extent = field === "x" || field === "width" ? slot.sizeX : slot.sizeY;
    return ((pixels - origin) / extent) * 100;
};
