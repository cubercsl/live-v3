import { useState } from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import {
    useTeamViewSlot,
    programRectangle,
    toPercent,
} from "./teamViewGeometry";
import { ComponentCanvas } from "./TeamViewComponentCanvas";
import type {
    ComponentRectangle,
    TeamViewComponent,
    TeamViewPosition,
} from "@shared/api";
import { programSize } from "../../../common/visualConfig";
import { componentUrl } from "../../../common/teamViewComponents";
import { BACKEND_ROOT } from "../config";
import type { TeamViewContentType } from "../services/teamViewService";
import { saveComponent } from "../services/teamViewComponents";

const defaultRect = { x: 3, y: 28, width: 17, height: 8 };
const layoutOf = (position: TeamViewPosition): TeamViewContentType =>
    position === "SINGLE"
        ? "single"
        : position.startsWith("PVP")
          ? "pvp"
          : "split";

const positionLabel = (position: TeamViewPosition, name: string) => {
    const layout = layoutOf(position);
    return layout === "single"
        ? name
        : `${layout === "pvp" ? "PvP" : "SplitScreen"} · ${name}`;
};

const newComponent = (layout: TeamViewContentType): TeamViewComponent => ({
    id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
        n.toString(16).padStart(8, "0"),
    ).join(""),
    name: "New component",
    url: "",
    layouts: { [layout]: defaultRect },
});

type Props = {
    initialId?: string;
    entries: TeamViewComponent[];
    initialPosition: TeamViewPosition;
    positionNames: Record<TeamViewPosition, string>;
    close: () => void;
    saved: () => void;
};

export const TeamViewComponentEditor = ({
    entries,
    initialPosition,
    initialId,
    positionNames,
    close,
    saved,
}: Props) => {
    const original = entries.find((entry) => entry.id === initialId);
    const [selected, setSelected] = useState<TeamViewComponent>(
        () => original ?? newComponent(layoutOf(initialPosition)),
    );
    const [position, setPosition] = useState(initialPosition);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const { slot, error: geometryError } = useTeamViewSlot(position);
    const layout = layoutOf(position);
    const rect = selected.layouts[layout];
    const pixels = rect && programRectangle(rect, slot);
    const limits = pixels && {
        x: [slot.positionX, slot.positionX + slot.sizeX - pixels.width],
        y: [slot.positionY, slot.positionY + slot.sizeY - pixels.height],
        width: [0, slot.positionX + slot.sizeX - pixels.x],
        height: [0, slot.positionY + slot.sizeY - pixels.y],
    };
    const update = (patch: Partial<TeamViewComponent>) =>
        setSelected((current) => ({ ...current, ...patch }));
    const place = (r: ComponentRectangle) =>
        update({ layouts: { ...selected.layouts, [layout]: r } });
    const previewEntries =
        initialId === undefined
            ? [...entries, selected]
            : entries.map((entry) =>
                  entry.id === initialId ? selected : entry,
              );
    const rects = Object.values<ComponentRectangle>(selected.layouts);
    const valid =
        selected.name.trim() &&
        componentUrl(selected.url, BACKEND_ROOT) &&
        rects.length > 0 &&
        rects.every(
            (r) =>
                r.x >= 0 &&
                r.y >= 0 &&
                r.width > 0 &&
                r.height > 0 &&
                r.x + r.width <= 100 &&
                r.y + r.height <= 100,
        );
    const submit = async () => {
        setSaving(true);
        try {
            await saveComponent(selected, initialId === undefined);
            saved();
        } catch (e) {
            setError(String(e));
            setSaving(false);
        }
    };
    return (
        <Dialog
            open
            fullWidth
            maxWidth="xl"
            slotProps={{
                paper: { sx: { height: "min(780px, calc(100dvh - 64px))" } },
            }}
            onClose={() => !saving && close()}
            aria-labelledby="component-editor-heading"
        >
            <DialogTitle id="component-editor-heading">
                {initialId === undefined ? "Add component" : "Edit component"}
            </DialogTitle>
            <DialogContent dividers sx={{ containerType: "size" }}>
                <Box
                    component="fieldset"
                    disabled={saving}
                    sx={{
                        m: 0,
                        p: 0,
                        border: 0,
                        minWidth: 0,
                        pointerEvents: saving ? "none" : "auto",
                    }}
                >
                    <Box
                        sx={{
                            display: "grid",
                            gap: 2,
                            gridTemplateColumns: {
                                xs: "1fr",
                                md: "minmax(0, 1fr) 240px",
                            },
                        }}
                    >
                        <Stack spacing={1.5} minWidth={0}>
                            <Stack direction="row" gap={1}>
                                <TextField
                                    select
                                    size="small"
                                    label="Canvas position"
                                    value={position}
                                    slotProps={{ select: { native: true } }}
                                    onChange={(event) =>
                                        setPosition(
                                            event.target
                                                .value as TeamViewPosition,
                                        )
                                    }
                                >
                                    {Object.entries(positionNames).map(
                                        ([id, name]) => (
                                            <option key={id} value={id}>
                                                {positionLabel(
                                                    id as TeamViewPosition,
                                                    name,
                                                )}
                                            </option>
                                        ),
                                    )}
                                </TextField>
                            </Stack>
                            <ComponentCanvas
                                entries={previewEntries}
                                selectedId={selected.id}
                                slot={slot}
                                layout={layout}
                                place={place}
                            />
                            <Typography
                                variant="caption"
                                color="text.secondary"
                            >
                                Program {programSize.width} ×{" "}
                                {programSize.height} px · Position (
                                {slot.positionX}, {slot.positionY}) ·{" "}
                                {slot.sizeX} × {slot.sizeY} px
                            </Typography>
                            {geometryError && (
                                <Alert severity="warning">
                                    {geometryError}
                                </Alert>
                            )}
                        </Stack>
                        <Stack spacing={2}>
                            <TextField
                                size="small"
                                label="Name"
                                value={selected.name}
                                onChange={(event) =>
                                    update({ name: event.target.value })
                                }
                            />
                            <TextField
                                size="small"
                                label="Webpage URL"
                                placeholder="/media/widgets/kpm/index.html"
                                value={selected.url}
                                error={
                                    !!selected.url &&
                                    !componentUrl(selected.url, BACKEND_ROOT)
                                }
                                onChange={(event) =>
                                    update({ url: event.target.value })
                                }
                            />
                            <FormControlLabel
                                label="Use in this layout"
                                control={
                                    <Checkbox
                                        checked={!!rect}
                                        onChange={(_, checked) => {
                                            const layouts = {
                                                ...selected.layouts,
                                            };
                                            if (checked)
                                                layouts[layout] = defaultRect;
                                            else delete layouts[layout];
                                            update({ layouts });
                                        }}
                                    />
                                }
                            />
                            {rect && (
                                <Box
                                    sx={{
                                        display: "grid",
                                        gridTemplateColumns: "1fr 1fr",
                                        gap: 1,
                                    }}
                                >
                                    {(
                                        ["x", "y", "width", "height"] as const
                                    ).map((field) => (
                                        <TextField
                                            key={field}
                                            label={field + " (px)"}
                                            size="small"
                                            type="number"
                                            value={
                                                Number.isFinite(pixels[field])
                                                    ? Number(
                                                          pixels[field].toFixed(
                                                              4,
                                                          ),
                                                      )
                                                    : ""
                                            }
                                            slotProps={{
                                                htmlInput: {
                                                    step: "any",
                                                    min: limits[field][0],
                                                    max: limits[field][1],
                                                },
                                            }}
                                            onChange={(event) =>
                                                place({
                                                    ...rect,
                                                    [field]:
                                                        event.target.value ===
                                                        ""
                                                            ? NaN
                                                            : toPercent(
                                                                  field,
                                                                  Number(
                                                                      event
                                                                          .target
                                                                          .value,
                                                                  ),
                                                                  slot,
                                                              ),
                                                })
                                            }
                                        />
                                    ))}
                                </Box>
                            )}
                        </Stack>
                    </Box>
                </Box>
                {error && <Alert severity="error">{error}</Alert>}
            </DialogContent>
            <DialogActions>
                <Button disabled={saving} onClick={close}>
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    disabled={
                        !valid ||
                        saving ||
                        (initialId !== undefined && !original) ||
                        JSON.stringify(selected) === JSON.stringify(original)
                    }
                    onClick={submit}
                >
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
};
