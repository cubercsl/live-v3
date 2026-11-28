import type { ComponentRectangle, TeamViewPosition } from "../generated/api";

export const rectangleStyle = (rect: ComponentRectangle) => ({
    position: "absolute" as const,
    left: rect.x + "%",
    top: rect.y + "%",
    width: rect.width + "%",
    height: rect.height + "%",
});

export const componentUrl = (value: string, backend: string) => {
    try {
        const url = new URL(value, backend);
        if (
            !["http:", "https:"].includes(url.protocol) ||
            url.username ||
            url.password
        )
            return null;
        if (/^https?:\/\//i.test(value)) return url;
        if (
            value.startsWith("/media/") &&
            url.pathname.startsWith("/media/") &&
            url.origin === new URL(backend).origin
        )
            return url;
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
    }
    return null;
};

export const componentFrameProps = (
    url: string,
    backend: string,
    teamId: string,
    position: TeamViewPosition,
) => {
    const source = componentUrl(url, backend);
    source?.searchParams.set("teamId", teamId);
    source?.searchParams.set("position", position);
    return {
        src: source?.href ?? "about:blank",
        sandbox: "allow-scripts",
        credentialless: "",
        referrerPolicy: "no-referrer" as const,
        tabIndex: -1,
        style: {
            display: "block",
            width: "100%",
            height: "100%",
            border: 0,
            pointerEvents: "none" as const,
        },
    };
};
