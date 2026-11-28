package org.icpclive.controllers

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import org.icpclive.api.*
import org.icpclive.cds.api.ContestInfo
import org.icpclive.cds.api.TeamMediaType
import org.icpclive.data.Manager
import kotlin.time.Duration.Companion.seconds

class TeamViewController(
    manager: Manager<TeamViewWidget>,
    scope: CoroutineScope,
    showOrderCounter: ShowOrderCounter,
    val position: TeamViewPosition,
    private val teamSpotlightFlow: Flow<KeyTeam>,
    private val contestInfoFlow: Flow<ContestInfo>,
    private val components: StateFlow<List<TeamViewComponent>>,
) : SingleWidgetController<ExternalTeamViewSettings, TeamViewWidget>(
    ExternalTeamViewSettings(), manager, scope, showOrderCounter
) {

    override suspend fun constructWidgetFlow(settings: ExternalTeamViewSettings): Flow<TeamViewWidget> {
        val processedSettingsFlow = if (settings.teamId == null) {
            flow {
                teamSpotlightFlow.collect { keyTeam ->
                    emit(settings.copy(teamId = keyTeam.teamId))
                    delay(30.seconds)
                }
            }
        } else {
            flowOf(settings)
        }
        val layout = when (position) {
            TeamViewPosition.SINGLE -> "single"
            TeamViewPosition.PVP_TOP, TeamViewPosition.PVP_BOTTOM -> "pvp"
            else -> "split"
        }
        return combine(contestInfoFlow, processedSettingsFlow, components) { contestInfo, settings, catalog ->
            val teamInfo = contestInfo.teams[settings.teamId] ?: return@combine null
            val content = settings.mediaTypes.map { teamInfo.medias[it].orEmpty() }

            val primary = content.getOrNull(0).orEmpty()
            val secondary = content.getOrNull(1).orEmpty()
            val achievement = teamInfo.medias[TeamMediaType.ACHIEVEMENT]?.takeIf { settings.showAchievement }.orEmpty()

            TeamViewWidget(
                OverlayTeamViewSettings(
                    teamInfo.id,
                    primary,
                    secondary,
                    settings.showTaskStatus,
                    achievement,
                    settings.showTimeLine,
                    position,
                    catalog.filter { it.id in settings.enabledComponentIds }.mapNotNull { component ->
                        component.layouts[layout]?.let { PlacedTeamViewComponent(component.id, component.name, component.url, it) }
                    }
                )
            )
        }.filterNotNull()
            .distinctUntilChangedBy { it.settings }
    }
}
