import { test as base, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

const test = base.extend<{ preview: string }>({
    preview: async ({}, use) => {
        const child = spawn(
            process.execPath,
            [
                fileURLToPath(
                    new URL("../team-view-preview.ts", import.meta.url),
                ),
                "0",
            ],
            { stdio: ["ignore", "pipe", "pipe"] },
        );
        const ready = new Promise<string>((resolve, reject) => {
            let output = "";
            child.stdout.on("data", (data) => {
                process.stdout.write(data);
                output += data.toString();
                const match = output.match(
                    /Interactive Team View and video preview: (http:\/\/127\.0\.0\.1:\d+\/)/,
                );
                if (match) resolve(match[1]);
            });
            child.stderr.on("data", (data) => process.stderr.write(data));
            child.on("error", reject);
            child.on("exit", (code) =>
                reject(new Error(`Preview exited: ${code}`)),
            );
        });
        try {
            await use(await ready);
        } finally {
            if (child.exitCode === null) {
                const exited = once(child, "exit");
                child.kill("SIGTERM");
                await exited;
            }
        }
    },
});

test("video preview follows immediate edits and Studio Apply with tab-local output", async ({
    page,
    context,
    preview,
}, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(preview);
    const controls = page.frameLocator("#controls"),
        program = page.frameLocator("#program");
    await expect(program.locator('[data-teamid="57"]')).toBeVisible();
    await expect
        .poll(() =>
            program
                .locator("video")
                .first()
                .evaluate((video: HTMLVideoElement) => video.currentTime),
        )
        .toBeGreaterThan(0);
    await controls.getByRole("button", { name: /^86:/ }).click();
    await expect(program.locator('[data-teamid="86"]')).toBeVisible();
    await expect(program.locator('[data-teamid="57"]')).toHaveCount(0);
    await controls.getByRole("switch", { name: "Studio", exact: true }).check();
    await controls.getByRole("button", { name: /^109:/ }).click();
    await controls
        .getByRole("group", { name: "Main content", exact: true })
        .getByRole("button", { name: "camera", exact: true })
        .click();
    await expect(program.locator('[data-teamid="86"]')).toBeVisible();
    await expect(program.locator('[data-teamid="109"]')).toHaveCount(0);
    await page.screenshot({
        path: info.outputPath("video-studio-draft.png"),
        fullPage: true,
        animations: "disabled",
    });
    await controls.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(program.locator('[data-teamid="109"]')).toBeVisible();
    await expect(program.locator('[data-teamid="86"]')).toHaveCount(0);
    await expect(program.locator("video")).toHaveCount(1);
    await expect(program.locator("video")).toHaveAttribute(
        "src",
        /109-camera\.webm$/,
    );
    await controls.getByRole("button", { name: /^57:/ }).click();
    await controls.getByRole("button", { name: "Discard changes" }).click();
    await expect(program.locator('[data-teamid="109"]')).toBeVisible();
    await page.reload();
    await expect(program.locator('[data-teamid="109"]')).toBeVisible();
    const second = await context.newPage();
    await second.goto(preview);
    await expect(
        second.frameLocator("#program").locator('[data-teamid="57"]'),
    ).toBeVisible();
    await expect(program.locator('[data-teamid="109"]')).toBeVisible();
    await second.close();
    const visible = controls
        .getByRole("group", { name: "Single position", exact: true })
        .getByRole("switch", { name: "Visible", exact: true });
    await visible.uncheck();
    await expect(program.locator("video")).toHaveCount(1);
    await controls.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(program.locator("video")).toHaveCount(0);
    expect(errors).toEqual([]);
});

test("failed preview submissions retain the live video", async ({
    page,
    preview,
}) => {
    await page.goto(preview + "?failSaves=1");
    const controls = page.frameLocator("#controls"),
        program = page.frameLocator("#program");
    await expect(program.locator('[data-teamid="57"]')).toBeVisible();
    await controls.getByRole("switch", { name: "Studio", exact: true }).check();
    await controls.getByRole("button", { name: /^86:/ }).click();
    await controls.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(
        controls.getByText("Failed to save /teamView: Preview save failure", {
            exact: true,
        }),
    ).toBeVisible();
    await expect(program.locator('[data-teamid="57"]')).toBeVisible();
    await expect(program.locator('[data-teamid="86"]')).toHaveCount(0);
    await expect(
        controls.getByRole("button", { name: "Apply", exact: true }),
    ).toBeEnabled();
});

test("extra component layout, position switches and Studio are independent of built-in media", async ({
    page,
    preview,
}) => {
    await page.goto(preview);
    const controls = page.frameLocator("#controls"),
        program = page.frameLocator("#program");
    const row = controls.getByRole("group", { name: "KPM", exact: true });
    const toggle = row.getByRole("button", { name: /^(Show|Hide)$/ });
    await expect(
        row.getByRole("button").filter({ hasText: /Edit|Delete|Show/ }),
    ).toHaveText(["Edit", "Delete", "Show"]);
    const card = program.frameLocator('iframe[title="KPM"]');
    await expect(toggle).toHaveText("Show");
    const video = await program.locator("video").first().elementHandle();
    await toggle.click();
    await expect(toggle).toHaveText("Hide");
    await expect(card.locator("output")).toHaveText(/^\d+$/);
    await row.getByRole("button", { name: "Edit", exact: true }).click();
    const editor = controls.getByRole("dialog");
    const canvas = editor.getByRole("group", { name: "Layout canvas" });
    const placeholder = canvas.getByText("KPM", { exact: true });
    await expect(placeholder).toBeVisible();
    await expect(editor.locator("iframe, video, audio")).toHaveCount(0);
    const dialogBox = await editor.boundingBox();
    const canvasBox = await canvas.boundingBox();
    await expect(editor.getByLabel("x (px)", { exact: true })).toHaveValue(
        "60.64",
    );
    for (const [position, x, y, w, h] of [
        ["PVP_BOTTOM", 16, 492, 1488, 508],
        ["BOTTOM_RIGHT", 760, 434.5, 744, 418.5],
        ["SINGLE", 16, 16, 1488, 984],
    ] as const) {
        await editor.getByLabel("Canvas position").selectOption(position);
        await expect.poll(() => editor.boundingBox()).toEqual(dialogBox);
        expect(await canvas.boundingBox()).toEqual(canvasBox);
        const area = await canvas
            .getByRole("group", { name: "Team View position" })
            .boundingBox();
        expect(
            Math.abs(area.x - canvasBox.x - (x * canvasBox.width) / 1920),
        ).toBeLessThan(1);
        expect(
            Math.abs(area.y - canvasBox.y - (y * canvasBox.width) / 1920),
        ).toBeLessThan(1);
        await expect(editor.getByLabel("x (px)", { exact: true })).toHaveValue(
            String(Number((x + 0.03 * w).toFixed(4))),
        );
        await expect(editor.getByLabel("y (px)", { exact: true })).toHaveValue(
            String(Number((y + 0.28 * h).toFixed(4))),
        );
    }
    const origin = await placeholder.boundingBox();
    await page.mouse.move(
        origin.x + origin.width / 2,
        origin.y + origin.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
        origin.x + origin.width / 2 + 30,
        origin.y + origin.height / 2 + 8,
        { steps: 6 },
    );
    await page.mouse.up();
    await expect(
        editor.getByRole("spinbutton", { name: "x (px)", exact: true }),
    ).not.toHaveValue("60.64");
    const bounds = await placeholder.locator("..").boundingBox();
    const right = bounds.x + bounds.width - 1,
        bottom = bounds.y + bounds.height - 1;
    await page.mouse.move(right, bottom);
    await page.mouse.down();
    await page.mouse.move(right + 22, bottom + 12, { steps: 6 });
    await page.mouse.up();
    await expect(
        editor.getByRole("spinbutton", { name: "width (px)", exact: true }),
    ).not.toHaveValue("252.96");
    await editor
        .getByRole("spinbutton", { name: "x (px)", exact: true })
        .fill("164.8");
    const frame = program.locator('iframe[title="KPM"]');
    const left = () => frame.evaluate((el) => el.parentElement.style.left);
    expect(await left()).toBe("3%");
    await editor.getByRole("button", { name: "Save" }).click();
    await expect.poll(left).toBe("10%");
    expect(await video.evaluate((el) => el.isConnected)).toBe(true);
    await controls.getByRole("button", { name: /^86:/ }).click();
    await expect(
        program
            .frameLocator('[data-teamid="86"] iframe[title="KPM"]')
            .locator("output"),
    ).toHaveText("0");
    await controls.getByRole("button", { name: /^109:/ }).click();
    const offline = program.frameLocator(
        '[data-teamid="109"] iframe[title="KPM"]',
    );
    await expect(offline.locator("output")).toHaveText("—");
    await expect(offline.getByText("LIVE")).toBeHidden();
    await controls.getByRole("switch", { name: "Studio", exact: true }).check();
    await toggle.click();
    await expect(offline.locator("output")).toBeVisible();
    await controls.getByRole("button", { name: "Discard changes" }).click();
    await expect(toggle).toHaveText("Hide");
    await toggle.click();
    await controls.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(frame).toHaveCount(0);
    await page.reload();
    await expect(toggle).toHaveText("Show");
});

test("PvP positions enable webpages independently and removal updates Program", async ({
    page,
    preview,
}) => {
    await page.goto(preview);
    const controls = page.frameLocator("#controls"),
        program = page.frameLocator("#program");
    await controls.getByRole("button", { name: "PVP", exact: true }).click();
    const top = controls.getByRole("group", {
        name: "Top position",
        exact: true,
    });
    const bottom = controls.getByRole("group", {
        name: "Bottom position",
        exact: true,
    });
    await top.getByRole("button", { name: "Show", exact: true }).click();
    await bottom.getByRole("button", { name: "Show", exact: true }).click();
    await controls
        .getByRole("group", { name: "KPM", exact: true })
        .getByRole("button", { name: "Show", exact: true })
        .click();
    const frame = program.locator('iframe[title="KPM"]');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute("src", /position=PVP_TOP/);
    await controls
        .getByRole("button", { name: "Target Bottom", exact: true })
        .click();
    await expect(
        controls
            .getByRole("group", { name: "KPM", exact: true })
            .getByRole("button", { name: "Show", exact: true }),
    ).toHaveText("Show");
    const players = await program.locator("video").elementHandles();
    await controls
        .getByRole("group", { name: "KPM", exact: true })
        .getByRole("button", { name: "Delete", exact: true })
        .click();
    const confirmation = controls.getByRole("dialog", { name: "Delete KPM?" });
    await expect(confirmation).toBeVisible();
    await expect(frame).toHaveCount(1);
    await confirmation.getByRole("button", { name: "Cancel" }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(frame).toHaveCount(1);
    await controls
        .getByRole("group", { name: "KPM", exact: true })
        .getByRole("button", { name: "Delete", exact: true })
        .click();
    await confirmation
        .getByRole("button", { name: "Delete", exact: true })
        .click();
    await expect(frame).toHaveCount(0);
    await expect(
        controls.getByRole("group", { name: "Extra components", exact: true }),
    ).toHaveCount(0);
    for (const player of players)
        expect(await player.evaluate((el) => el.isConnected)).toBe(true);
});

test("add creates a draft and row actions target the selected component", async ({
    page,
    preview,
}) => {
    await page.goto(preview);
    const controls = page.frameLocator("#controls");
    const add = controls.getByRole("button", {
        name: "Add component",
        exact: true,
    });
    const dialog = controls.getByRole("dialog");
    await add.click();
    await dialog.getByLabel("Name", { exact: true }).fill("Discarded");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(
        controls.getByRole("group", { name: "Discarded", exact: true }),
    ).toHaveCount(0);
    await add.click();
    await dialog.getByLabel("Name", { exact: true }).fill("Activity");
    await dialog
        .getByLabel("Webpage URL")
        .fill("/media/widgets/kpm/index.html?color=blue");
    await dialog.getByRole("button", { name: "Save" }).click();
    const row = controls.getByRole("group", { name: "Activity", exact: true });
    const rows = controls
        .getByRole("group", { name: "Extra components", exact: true })
        .getByRole("group");
    await expect(row.getByRole("button", { name: "Move down" })).toBeDisabled();
    await row.getByRole("button", { name: "Move up" }).click();
    await expect(rows.first()).toHaveAttribute("aria-label", "Activity");
    await expect(row.getByRole("button", { name: "Move up" })).toBeDisabled();
    await row.getByRole("button", { name: "Move down" }).click();
    await expect(rows.first()).toHaveAttribute("aria-label", "KPM");
    await row.getByRole("button", { name: "Edit" }).click();
    await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue(
        "Activity",
    );
    await expect(
        dialog.getByRole("button", { name: /move|remove/i }),
    ).toHaveCount(0);
    await expect(dialog.getByRole("list")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await row.getByRole("button", { name: "Delete" }).click();
    await controls
        .getByRole("dialog", { name: "Delete Activity?" })
        .getByRole("button", { name: "Delete", exact: true })
        .click();
    await expect(row).toHaveCount(0);
    await expect(
        controls.getByRole("group", { name: "KPM", exact: true }),
    ).toBeVisible();
    await expect(add).toBeEnabled();
});
