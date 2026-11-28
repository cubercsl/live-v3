export const programSize = { width: 1920, height: 1080 };

export function Location(
    positionX: number,
    positionY: number,
    sizeX: number,
    sizeY: number,
) {
    return {
        positionX: positionX,
        positionY: positionY,
        sizeX: sizeX,
        sizeY: sizeY,
    };
}
export const teamViewPositions = {
    teamViewSingle: Location(16, 16, 1488, 984),
    teamViewPvpTop: Location(16, 16, 1488, 984 / 2 + 16),
    teamViewPvpBottom: Location(16, 16 + 984 / 2 - 16, 1488, 984 / 2 + 16),
    teamViewTopLeft: Location(16, 16, 1488 / 2, 837 / 2),
    teamViewTopRight: Location(16 + 1488 / 2, 16, 1488 / 2, 837 / 2),
    teamViewBottomLeft: Location(16, 16 + 837 / 2, 1488 / 2, 837 / 2),
    teamViewBottomRight: Location(
        16 + 1488 / 2,
        16 + 837 / 2,
        1488 / 2,
        837 / 2,
    ),
};

export function isObject(value): boolean {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Scene names are not split, so that they can't be mangled by the expansion.
export function expandDots(config, result = {}, splitKeys = true) {
    for (const key in config) {
        const value = config[key];
        const parts = splitKeys ? key.split(".") : [key];
        let current = result;
        for (let i = 0; i < parts.length - 1; i++) {
            if (!(parts[i] in current)) {
                current[parts[i]] = {};
            }
            current = current[parts[i]];
        }
        const name = parts[parts.length - 1];
        if (isObject(value)) {
            current[name] = expandDots(value, current[name], name !== "SCENES");
        } else {
            current[name] = value;
        }
    }
    return result;
}
