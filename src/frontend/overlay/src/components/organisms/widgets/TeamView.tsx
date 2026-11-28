import React, {
    useEffect,
    useLayoutEffect,
    useState,
    useCallback,
} from "react";
import { useTransitionState } from "react-transition-state";
import styled, { Keyframes, keyframes } from "styled-components";
import c from "../../../config";
import { OverlayTeamViewSettings, TeamViewPosition, Widget } from "@shared/api";
import {
    OverlayWidgetC,
    OverlayWidgetProps,
} from "@/components/organisms/widgets/types";
import { TeamViewMedia, useTeamViewMedia } from "../holder/TeamViewMedia";
import TimeLine, {
    TimeLineBackground,
} from "@/components/organisms/holder/TimeLine";
import { ContestantViewCorner } from "@/components/molecules/info/ContestantViewCorner";
import { ContestantViewLine } from "@/components/molecules/info/ContestantViewLine";
import { LocationRectangle } from "@/utils/location-rectangle";

import {
    rectangleStyle,
    componentFrameProps,
} from "@shared/teamViewComponents";

const slideIn = keyframes`
    from {
        opacity: 0;
    }
    to {
        opacity: 1;
    }
`;

const slideOut = keyframes`
    from {
        opacity: 1;
    }
    to {
        opacity: 0;
    }
`;

const RoundedTeamMediaHolder = styled(TeamViewMedia)`
    border-radius: ${c.GLOBAL_BORDER_RADIUS};
    border-top-right-radius: 0;
`;

const TeamViewContainer = styled.div.attrs({
    className: "TeamViewContainer",
})<{ show: boolean; animation?: Keyframes; animationStyle: string }>`
    width: 100%;
    height: 100%;
    display: flex;
    visibility: ${(props) => (props.show ? "visible" : "hidden")};
    flex-direction: column;
    justify-content: start;
    align-items: flex-end;
    position: absolute;
    animation: ${(props) => props.animation} ${c.TEAM_VIEW_APPEAR_TIME}ms
        ${(props) => props.animationStyle};
    animation-fill-mode: forwards;
`;

type CommonContentProps = {
    location: LocationRectangle;
    position?: TeamViewPosition;
    media: ReturnType<typeof useTeamViewMedia>;
    audioEnabled: boolean;
} & OverlayTeamViewSettings;

const PrimaryMediaWrapper = styled.div`
    position: absolute;
    width: 100%;
    height: 100%;
    z-index: 1;
    overflow: hidden;
`;

const AchievementWrapper = styled.div`
    position: absolute;
    width: 100%;
    height: 100%;
    overflow: hidden;
    z-index: 2;
`;

const TeamViewGrid = styled.div<{
    $secondaryY: number;
    $achievementY: number;
}>`
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: 1fr ${(props) =>
            ((props.$secondaryY * 2) / 9) * 16}px;
    grid-template-rows: 1fr [timeline-start] ${(p) => p.$achievementY}px;
    z-index: 3;
    border-radius: ${c.GLOBAL_BORDER_RADIUS};
`;

const SingleSideColumn = styled.div`
    grid-column: 2;
    grid-row: 1 / -1;
    position: relative;
`;

const SingleSecondaryMedia = styled.div`
    position: absolute;
    width: 100%;
    overflow: hidden;
    z-index: 3;
    transition-property: bottom, height;
    transition-duration: ${c.TEAM_VIEW_APPEAR_TIME}ms;
    transition-timing-function: ease-in-out;
`;

const TaskStatusWrapper = styled.div`
    display: grid;
    align-items: end;
    overflow: hidden;
    border-radius: ${c.GLOBAL_BORDER_RADIUS};
`;

const SingleTaskStatus = styled(TaskStatusWrapper)`
    position: absolute;
    top: 0;
    width: 100%;
`;

const TimelineWrapper = styled.div`
    grid-column: 1 / 2;
    grid-row: timeline-start / -1;
    display: grid;
    align-items: end;
`;

const AchievementGridWrapper = styled.div`
    grid-column: 1 / 3;
    grid-row: 1 / -1;
    position: relative;
    z-index: 2;
`;

const useInfoFade = (visible: boolean, transitionProperty = "opacity") => {
    const [state, toggle] = useTransitionState({
        initialEntered: visible,
        mountOnEnter: true,
        unmountOnExit: true,
        preEnter: true,
        timeout: c.TEAM_VIEW_APPEAR_TIME,
    });
    useLayoutEffect(() => toggle(visible), [toggle, visible]);
    return {
        mounted: state.isMounted,
        style: {
            opacity:
                state.status === "entering" || state.status === "entered"
                    ? 1
                    : 0,
            transitionProperty,
            transitionDuration: `${c.TEAM_VIEW_APPEAR_TIME}ms`,
            transitionTimingFunction: "ease-in-out",
        },
    };
};

const teamViewVariant = (position: TeamViewPosition | undefined) => {
    if (position === TeamViewPosition.SINGLE || position === undefined) {
        return "single";
    } else if (
        position === TeamViewPosition.PVP_TOP ||
        position === TeamViewPosition.PVP_BOTTOM
    ) {
        return "pvp";
    }
    return "split";
};

const SingleContent = ({
    teamId,
    primary,
    secondary,
    achievement,
    showTaskStatus,
    showTimeLine,
    location,
    media,
    audioEnabled,
}: CommonContentProps) => {
    const taskStatus = useInfoFade(showTaskStatus, "opacity, bottom");
    const timeline = useInfoFade(showTimeLine);
    const achievementY = Math.max(
        0,
        location.sizeY - (location.sizeX / 16) * 9,
    );
    const secondaryY =
        achievementY > 0
            ? achievementY
            : (location.sizeY * c.TEAMVIEW_FULLSCREEN_SECONDARY_FACTOR) / 2;
    const hasPrimary = (primary?.length ?? 0) > 0;
    const hasSecondary = media.presented.secondary.length > 0;
    const mountSecondary = secondary.length > 0;
    const hasAchievement = media.presented.achievement.length > 0;
    const mountAchievement = achievement.length > 0;
    const useFooter = hasAchievement || showTimeLine;
    const cameraBottom = useFooter ? 0 : achievementY;
    const cameraHeight = useFooter ? secondaryY + achievementY : 2 * secondaryY;
    const statusBottom = hasSecondary
        ? cameraBottom + cameraHeight
        : achievementY;
    return (
        <>
            {hasPrimary && (
                <PrimaryMediaWrapper>
                    <RoundedTeamMediaHolder
                        {...media}
                        role="primary"
                        audioEnabled={audioEnabled}
                    />
                </PrimaryMediaWrapper>
            )}
            <TeamViewGrid $secondaryY={secondaryY} $achievementY={achievementY}>
                {mountAchievement && (
                    <AchievementGridWrapper>
                        <AchievementWrapper>
                            <TeamViewMedia
                                {...media}
                                role="achievement"
                                audioEnabled={audioEnabled}
                            />
                        </AchievementWrapper>
                    </AchievementGridWrapper>
                )}
                <SingleSideColumn>
                    {mountSecondary && (
                        <SingleSecondaryMedia
                            style={{
                                bottom: cameraBottom,
                                height: cameraHeight,
                            }}
                        >
                            <RoundedTeamMediaHolder
                                {...media}
                                role="secondary"
                                audioEnabled={audioEnabled}
                            />
                        </SingleSecondaryMedia>
                    )}
                    {taskStatus.mounted && (
                        <SingleTaskStatus
                            data-team-view-info="task-status"
                            style={{
                                ...taskStatus.style,
                                bottom: statusBottom,
                            }}
                        >
                            <ContestantViewCorner
                                teamId={teamId}
                                isSmall={false}
                            />
                        </SingleTaskStatus>
                    )}
                </SingleSideColumn>
                {timeline.mounted && (
                    <TimelineWrapper
                        data-team-view-info="timeline"
                        style={timeline.style}
                    >
                        <div>
                            <TimeLine teamId={teamId} />
                        </div>
                    </TimelineWrapper>
                )}
                {timeline.mounted && (
                    <TimeLineBackground
                        teamId={teamId}
                        style={timeline.style}
                    />
                )}
            </TeamViewGrid>
        </>
    );
};

type PVPWrapperProps = { $isTop: boolean };

const PVPGrid = styled.div<
    { $primaryY: number; $secondaryY: number } & PVPWrapperProps
>`
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: ${(props) =>
            (props.$primaryY / c.PVP_ASPECT_RATIO_HEIGHT) *
            c.PVP_ASPECT_RATIO_WIDTH}px ${(props) =>
            (props.$secondaryY / c.PVP_ASPECT_RATIO_HEIGHT) *
            c.PVP_ASPECT_RATIO_WIDTH}px;
    grid-template-rows: ${(props) =>
        props.$isTop
            ? `${props.$secondaryY}px 1fr ${c.PVP_TABLE_ROW_HEIGHT * c.PVP_TABLE_ROW_HEIGHT_MULTIPLIER}px ${c.PVP_TABLE_ROW_HEIGHT * c.PVP_TABLE_ROW_HEIGHT_OFFSET_MULTIPLIER}px`
            : `${c.PVP_TABLE_ROW_HEIGHT * c.PVP_TABLE_ROW_HEIGHT_OFFSET_MULTIPLIER}px ${c.PVP_TABLE_ROW_HEIGHT * c.PVP_TABLE_ROW_HEIGHT_MULTIPLIER}px 1fr ${props.$secondaryY}px`};
    z-index: 1;
    border-radius: ${c.GLOBAL_BORDER_RADIUS};
    overflow: hidden;
`;

const PVPPrimaryMediaWrapper = styled.div<PVPWrapperProps>`
    grid-column: 1 / 2;
    grid-row: ${(props) => (props.$isTop ? "1 / 4" : "2 / 5")};
`;

const PVPSecondaryMediaWrapper = styled.div<PVPWrapperProps>`
    grid-column: 2;
    grid-row: ${(props) => (props.$isTop ? "1 / 2" : "4 / 5")};
`;

const PVPTaskStatusWrapper = styled.div<PVPWrapperProps>`
    position: absolute;
    width: 100%;
    height: ${c.PVP_TABLE_ROW_HEIGHT * 3 + "px"};
    top: ${(props) => (props.$isTop ? "auto" : 0)};
    bottom: ${(props) => (!props.$isTop ? "auto" : 0)};
    z-index: 2;
    overflow: hidden;
    display: grid;
    justify-items: end;
`;

const PVPAchievementWrapper = styled.div<PVPWrapperProps>`
    grid-column: 2;
    grid-row: ${(props) => (props.$isTop ? "2 / 3" : "3 / 4")};
    display: grid;
    position: relative;
    background: ${c.PVP_BACKGROUND};
    overflow: hidden;
`;

const PVPTackStatusBackWrapper = styled.div<PVPWrapperProps>`
    grid-column: 2;
    grid-row: ${(props) => (props.$isTop ? "3 / 4" : "2 / 3")};
    background: ${c.PVP_BACKGROUND};
`;

const PVPAchievementInnerWrapper = styled.div`
    position: absolute;
    width: ${c.PVP_ACHIEVEMENT_WIDTH};
    bottom: ${c.PVP_ACHIEVEMENT_BOTTOM_OFFSET};
    z-index: 4;

    object {
        width: 100%;
        height: 100%;
    }
`;

const PVPContent = ({
    teamId,
    primary,
    secondary,
    achievement,
    showTaskStatus,
    showTimeLine,
    location,
    position,
    media,
    audioEnabled,
}: CommonContentProps) => {
    const taskStatus = useInfoFade(showTaskStatus);
    const timeline = useInfoFade(showTimeLine);
    const isTop = position === TeamViewPosition.PVP_TOP;
    const primaryY = location.sizeY - 0.5 * c.PVP_TABLE_ROW_HEIGHT;
    const secondaryY =
        ((location.sizeX -
            ((location.sizeY - 0.5 * c.PVP_TABLE_ROW_HEIGHT) / 9) * 16) /
            16) *
        9;
    const hasPrimary = (primary?.length ?? 0) > 0;
    const mountSecondary = secondary.length > 0;
    const mountAchievement = achievement.length > 0;
    return (
        <>
            <PVPGrid
                $primaryY={primaryY}
                $secondaryY={secondaryY}
                $isTop={isTop}
            >
                {hasPrimary && (
                    <PVPPrimaryMediaWrapper $isTop={isTop}>
                        <TeamViewMedia
                            {...media}
                            role="primary"
                            audioEnabled={audioEnabled}
                        />
                    </PVPPrimaryMediaWrapper>
                )}
                {mountSecondary && (
                    <PVPSecondaryMediaWrapper $isTop={isTop}>
                        <TeamViewMedia
                            {...media}
                            role="secondary"
                            audioEnabled={audioEnabled}
                        />
                    </PVPSecondaryMediaWrapper>
                )}
                {mountAchievement && (
                    <PVPAchievementWrapper $isTop={isTop}>
                        <PVPAchievementInnerWrapper>
                            <TeamViewMedia
                                {...media}
                                role="achievement"
                                audioEnabled={audioEnabled}
                            />
                        </PVPAchievementInnerWrapper>
                    </PVPAchievementWrapper>
                )}
                {timeline.mounted && (
                    <PVPAchievementWrapper
                        $isTop={isTop}
                        data-team-view-info="timeline"
                        style={timeline.style}
                    >
                        <TimeLine teamId={teamId} isPvp={true} />
                    </PVPAchievementWrapper>
                )}
                <PVPTackStatusBackWrapper $isTop={isTop} />
            </PVPGrid>
            {taskStatus.mounted && (
                <PVPTaskStatusWrapper
                    $isTop={isTop}
                    data-team-view-info="task-status"
                    style={taskStatus.style}
                >
                    <ContestantViewLine
                        teamId={teamId}
                        isTop={isTop}
                        tasksContainerY={(secondaryY / 9) * 16}
                    />
                </PVPTaskStatusWrapper>
            )}
        </>
    );
};

const SplitScreenGrid = styled.div<{ $secondaryY: number }>`
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: 1fr ${(props) =>
            (props.$secondaryY / c.PVP_ASPECT_RATIO_HEIGHT) *
            c.PVP_ASPECT_RATIO_WIDTH}px;
    grid-template-rows: 1fr [secondary-start] ${(props) =>
            props.$secondaryY / c.PVP_SECONDARY_DIVISOR}px ${(props) =>
            props.$secondaryY /
            c.PVP_SECONDARY_DIVISOR}px [secondary-end timeline-start];
    z-index: 3;
    border-radius: ${c.GLOBAL_BORDER_RADIUS};
`;

const SplitSecondaryMedia = styled.div`
    grid-column: 2 / 3;
    grid-row: secondary-start / secondary-end;
    overflow: hidden;
    z-index: 3;
`;

const SplitTaskStatus = styled(TaskStatusWrapper)<{ $withSecondary: boolean }>`
    grid-column: 2 / 3;
    grid-row: 1 /
        ${(p) => (p.$withSecondary ? "secondary-start" : "timeline-start")};
`;

const SplitContent = ({
    teamId,
    primary,
    secondary,
    showTaskStatus,
    location,
    media,
    audioEnabled,
}: CommonContentProps) => {
    const taskStatus = useInfoFade(showTaskStatus);
    const hasPrimary = (primary?.length ?? 0) > 0;
    const hasSecondary = media.presented.secondary.length > 0;
    const mountSecondary = secondary.length > 0;
    return (
        <>
            {hasPrimary && (
                <PrimaryMediaWrapper>
                    <RoundedTeamMediaHolder
                        {...media}
                        role="primary"
                        audioEnabled={audioEnabled}
                    />
                </PrimaryMediaWrapper>
            )}
            <SplitScreenGrid
                $secondaryY={location.sizeY * c.SPLITSCREEN_SECONDARY_FACTOR}
            >
                {mountSecondary && (
                    <SplitSecondaryMedia>
                        <RoundedTeamMediaHolder
                            {...media}
                            role="secondary"
                            audioEnabled={audioEnabled}
                        />
                    </SplitSecondaryMedia>
                )}
                {taskStatus.mounted && (
                    <SplitTaskStatus
                        data-team-view-info="task-status"
                        style={taskStatus.style}
                        $withSecondary={hasSecondary}
                    >
                        <ContestantViewCorner teamId={teamId} isSmall={false} />
                    </SplitTaskStatus>
                )}
            </SplitScreenGrid>
        </>
    );
};

export const TeamView: OverlayWidgetC<Widget.TeamViewWidget> = ({
    widgetData,
    transitionState,
}) => {
    const settings = widgetData.settings;
    const [curSettings, setCurSettings] = useState(settings);
    const [loadedSettings, setLoadedSettings] =
        useState<OverlayTeamViewSettings | null>(null);
    const sameTeam = settings.teamId === curSettings.teamId;
    if (sameTeam && settings !== curSettings) {
        setCurSettings(settings);
    }
    const nextSettings = sameTeam ? null : settings;
    const onNextLoaded = useCallback(
        () => setLoadedSettings(nextSettings),
        [nextSettings],
    );

    useEffect(() => {
        if (nextSettings === null || loadedSettings !== nextSettings) return;
        const timeout = setTimeout(() => {
            setCurSettings(nextSettings);
            setLoadedSettings(null);
        }, c.TEAM_VIEW_APPEAR_TIME);
        return () => clearTimeout(timeout);
    }, [nextSettings, loadedSettings]);

    return (
        <>
            <TeamViewSingleContent
                key={curSettings?.teamId}
                widgetData={{ ...widgetData, settings: curSettings }}
                transitionState={transitionState}
                audioEnabled={
                    nextSettings === null || loadedSettings !== nextSettings
                }
            />
            {nextSettings && (
                <TeamViewSingleContent
                    key={nextSettings?.teamId}
                    widgetData={{ ...widgetData, settings: nextSettings }}
                    transitionState={transitionState}
                    onLoaded={onNextLoaded}
                    audioEnabled={loadedSettings === nextSettings}
                />
            )}
        </>
    );
};

type TeamViewSingleContentProps = OverlayWidgetProps<Widget.TeamViewWidget> & {
    onLoaded?: () => void;
    audioEnabled?: boolean;
};

export const TeamViewSingleContent: React.FC<TeamViewSingleContentProps> = ({
    widgetData: { settings, widgetLocationId },
    transitionState,
    onLoaded,
    audioEnabled = true,
}) => {
    const media = useTeamViewMedia(settings);
    const { position } = settings;
    const location = c.WIDGET_POSITIONS[widgetLocationId] as LocationRectangle;
    const variant = teamViewVariant(position);

    const isLoaded = media.loaded;

    useLayoutEffect(() => {
        if (isLoaded && onLoaded) {
            onLoaded();
        }
    }, [isLoaded, onLoaded]);

    const props = {
        ...media.settings,
        media,
        audioEnabled: audioEnabled && isLoaded,
        location,
    };
    return (
        <TeamViewContainer
            show={isLoaded}
            animation={
                isLoaded && (transitionState === "exiting" ? slideOut : slideIn)
            }
            animationStyle={
                transitionState === "exiting" ? "ease-in" : "ease-out"
            }
            data-teamid={settings?.teamId}
        >
            {variant === "single" && <SingleContent {...props} />}
            {variant === "pvp" && <PVPContent {...props} />}
            {variant === "split" && <SplitContent {...props} />}
            {!!props.extraComponents?.length && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        overflow: "hidden",
                        pointerEvents: "none",
                        zIndex: 5,
                    }}
                >
                    {props.extraComponents.map(({ id, name, url, rect }) => (
                        <div key={id} style={rectangleStyle(rect)}>
                            <iframe
                                title={name}
                                {...componentFrameProps(
                                    url,
                                    c.BASE_URL_BACKEND,
                                    settings.teamId,
                                    position,
                                )}
                            />
                        </div>
                    ))}
                </div>
            )}
        </TeamViewContainer>
    );
};
TeamView.ignoreAnimation = true;
TeamView.overrideTimeout = c.TEAM_VIEW_APPEAR_TIME;
