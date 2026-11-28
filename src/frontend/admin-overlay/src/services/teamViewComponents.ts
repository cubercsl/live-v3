import { useCallback, useEffect, useRef, useState } from "react";
import type { TeamViewComponent } from "@shared/api";
import { BASE_URL_BACKEND } from "../config";
import { useReloadHandler } from "./reloadHandler";

type OrderingTarget = { neighborId: string };
const endpoint = BASE_URL_BACKEND + "/teamViewComponents";
const changeCatalog = async (
    path: string,
    method: string,
    body?: TeamViewComponent | OrderingTarget,
) => {
    const response = await fetch(endpoint + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!response.ok)
        throw new Error((await response.json()).message ?? response.statusText);
};

export const saveComponent = (component: TeamViewComponent, create: boolean) =>
    create
        ? changeCatalog("/add", "POST", component)
        : changeCatalog(
              "/" + encodeURIComponent(component.id),
              "PUT",
              component,
          );

export const useComponentCatalog = () => {
    const [entries, setEntries] = useState<TeamViewComponent[]>();
    const [error, setError] = useState("");
    const version = useRef(0);
    const load = useCallback(async () => {
        const revision = ++version.current;
        try {
            const response = await fetch(endpoint);
            if (!response.ok) throw new Error(response.statusText);
            const next: TeamViewComponent[] = await response.json();
            if (!Array.isArray(next))
                throw new Error("Invalid component catalog");
            if (version.current === revision) {
                setEntries(next);
                setError("");
            }
        } catch (e) {
            if (version.current === revision) setError(String(e));
        }
    }, []);
    const reload = useReloadHandler();
    useEffect(() => {
        void load();
        const onAction = (path: string) => {
            if (
                path === "/api/admin/teamViewComponents" ||
                path.startsWith("/api/admin/teamViewComponents/")
            )
                void load();
        };
        reload.subscribe(onAction);
        return () => {
            reload.unsubscribe(onAction);
            version.current++;
        };
    }, [load, reload]);
    const [busy, setBusy] = useState(false);
    const change = async (
        path: string,
        method: string,
        body?: OrderingTarget,
    ) => {
        setBusy(true);
        try {
            await changeCatalog(path, method, body);
            await load();
            return true;
        } catch (e) {
            setError(String(e));
            return false;
        } finally {
            setBusy(false);
        }
    };
    const remove = (id: string) =>
        change("/" + encodeURIComponent(id), "DELETE");
    const move = (id: string, neighbor: string, after: boolean) =>
        change(
            "/" + encodeURIComponent(id) + (after ? "/after" : "/before"),
            "PUT",
            { neighborId: neighbor },
        );
    return { entries, error, load, busy, remove, move };
};
