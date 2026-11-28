import { useState, useEffect } from "react";
import { Box, Typography } from "@mui/material";
import { Rnd } from "react-rnd";
import type { ComponentRectangle, TeamViewComponent } from "@shared/api";
import { programSize } from "../../../common/visualConfig";
import type { TeamViewContentType } from "../services/teamViewService";
import { programRectangle, type Slot } from "./teamViewGeometry";

type CanvasProps = {
    entries: TeamViewComponent[];
    slot: Slot;
    layout: TeamViewContentType;
    selectedId: string;
    place: (rect: ComponentRectangle) => void;
};

export const ComponentCanvas = ({
    entries,
    slot,
    layout,
    selectedId,
    place,
}: CanvasProps) => {
    const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
    const [scale, setScale] = useState(0);
    useEffect(() => {
        if (!canvas) return;
        const observer = new ResizeObserver(([entry]) =>
            setScale(entry.contentRect.width / programSize.width),
        );
        observer.observe(canvas);
        return () => observer.disconnect();
    }, [canvas]);
    const width = slot.sizeX * scale,
        height = slot.sizeY * scale;
    const updateBounds = (x: number, y: number, w: number, h: number) => {
        const boundedWidth = Math.min(100, (w / width) * 100),
            boundedHeight = Math.min(100, (h / height) * 100);
        place({
            x: Math.max(0, Math.min((x / width) * 100, 100 - boundedWidth)),
            y: Math.max(0, Math.min((y / height) * 100, 100 - boundedHeight)),
            width: boundedWidth,
            height: boundedHeight,
        });
    };
    return (
        <Box
            ref={setCanvas}
            role="group"
            aria-label="Layout canvas"
            sx={{
                width: "100%",
                maxWidth: { md: "max(280px, calc((100cqh - 88px) * 16 / 9))" },
                aspectRatio: programSize.width + "/" + programSize.height,
                position: "relative",
                overflow: "hidden",
                borderRadius: 1,
                bgcolor: "#101722",
            }}
        >
            <Box
                role="group"
                aria-label="Team View position"
                sx={{
                    position: "absolute",
                    boxShadow: "inset 0 0 0 1px #7f91a5",
                    bgcolor: "#24303e",
                    backgroundImage:
                        "linear-gradient(to right,#ffffff12 1px,transparent 1px),linear-gradient(to bottom,#ffffff12 1px,transparent 1px)",
                    backgroundSize: "10% 10%",
                }}
                style={{
                    left: slot.positionX * scale,
                    top: slot.positionY * scale,
                    width,
                    height,
                }}
            >
                {scale > 0 &&
                    entries.map((entry) => {
                        const r = entry.layouts[layout];
                        if (!r || !Object.values(r).every(Number.isFinite))
                            return null;
                        const px = programRectangle(r, slot);
                        const active = selectedId === entry.id;
                        return (
                            <Rnd
                                key={entry.id}
                                bounds="parent"
                                minWidth={1}
                                minHeight={1}
                                position={{
                                    x: (px.x - slot.positionX) * scale,
                                    y: (px.y - slot.positionY) * scale,
                                }}
                                size={{
                                    width: px.width * scale,
                                    height: px.height * scale,
                                }}
                                disableDragging={!active}
                                enableResizing={active}
                                style={{
                                    border: active
                                        ? "2px solid #8fc5ff"
                                        : "1px solid #8392a5",
                                    background: active
                                        ? "#385c82"
                                        : "#37435488",
                                    pointerEvents: active ? "auto" : "none",
                                    color: "#fff",
                                    display: "grid",
                                    alignItems: "center",
                                    boxSizing: "border-box",
                                }}
                                resizeHandleStyles={
                                    active
                                        ? {
                                              bottomRight: {
                                                  width: 10,
                                                  height: 10,
                                                  right: -4,
                                                  bottom: -4,
                                                  background: "#b2d8ff",
                                              },
                                          }
                                        : undefined
                                }
                                onDragStop={(_, d) =>
                                    place({
                                        ...r,
                                        x: Math.max(
                                            0,
                                            Math.min(
                                                (d.x / width) * 100,
                                                100 - r.width,
                                            ),
                                        ),
                                        y: Math.max(
                                            0,
                                            Math.min(
                                                (d.y / height) * 100,
                                                100 - r.height,
                                            ),
                                        ),
                                    })
                                }
                                onResizeStop={(_, _dir, el, _delta, pos) => {
                                    const bounds = el.getBoundingClientRect();
                                    updateBounds(
                                        pos.x,
                                        pos.y,
                                        bounds.width,
                                        bounds.height,
                                    );
                                }}
                            >
                                <Typography
                                    component="span"
                                    noWrap
                                    sx={{
                                        px: 1,
                                        fontSize: 13,
                                        fontWeight: 600,
                                        userSelect: "none",
                                    }}
                                >
                                    {entry.name || "Untitled"}
                                </Typography>
                            </Rnd>
                        );
                    })}
            </Box>
        </Box>
    );
};
