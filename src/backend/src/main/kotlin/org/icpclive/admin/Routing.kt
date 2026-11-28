package org.icpclive.admin

import io.ktor.http.content.*
import io.ktor.server.auth.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.util.cio.*
import io.ktor.utils.io.*
import kotlinx.serialization.Serializable
import org.icpclive.Config
import org.icpclive.api.TeamViewComponent
import org.icpclive.api.TeamViewPosition
import org.icpclive.api.TeamViewPositionState
import org.icpclive.api.WidgetUsageStatisticsEntry
import org.icpclive.data.Controllers
import org.icpclive.data.DataBus
import org.icpclive.server.ApiActionException
import org.icpclive.server.adminApiAction
import org.icpclive.server.configureDefaultConfigRouting

@Serializable
private data class OrderingTarget(val neighborId: String)

context(controllers: Controllers, dataBus: DataBus)
fun Route.configureAdminApiRouting() {
    authenticate("admin-api-auth") {
        route("/queue") { setupController(controllers.queue) }
        route("/statistics") { setupController(controllers.statistics) }
        route("/ticker") { setupController(controllers.ticker) }
        route("/scoreboard") {
            setupController(controllers.scoreboard)
            get("/regions") {
                call.respond(getRegions())
            }
        }
        route("/teamViewComponents") {
            get { call.respond(controllers.teamViewComponents.entries.value) }
            delete("/{id}") {
                call.adminApiAction { controllers.teamViewComponents.remove(call.parameters["id"]!!) }
            }
            fun validateChange(change: () -> Unit) {
                try {
                    change()
                } catch (e: IllegalArgumentException) {
                    throw ApiActionException(e.message ?: "Invalid component catalog", e)
                }
            }
            post {
                call.adminApiAction {
                    val entries = call.safeReceive<List<TeamViewComponent>>()
                    validateChange { controllers.teamViewComponents.save(entries) }
                }
            }
            post("/add") {
                call.adminApiAction {
                    val component = call.safeReceive<TeamViewComponent>()
                    validateChange { controllers.teamViewComponents.add(component) }
                }
            }
            put("/{id}") {
                call.adminApiAction {
                    val component = call.safeReceive<TeamViewComponent>()
                    validateChange { controllers.teamViewComponents.edit(call.parameters["id"]!!, component) }
                }
            }
            for (placement in listOf("before", "after")) {
                put("/{id}/$placement") {
                    call.adminApiAction {
                        val neighbor = call.safeReceive<OrderingTarget>().neighborId
                        validateChange { controllers.teamViewComponents.move(call.parameters["id"]!!, neighbor, placement == "after") }
                    }
                }
            }
        }
        fun Route.setupTeamViews(name: String, vararg positions: TeamViewPosition) {
            route("/$name") {
                setupControllerGroup(positions.associate { it.name to controllers.teamView(it) })
                post("/apply") {
                    call.adminApiAction {
                        val states = call.safeReceive<Map<TeamViewPosition, TeamViewPositionState>>()
                        if (states.keys != positions.toSet()) {
                            throw ApiActionException("Expected states for exactly these positions: ${positions.joinToString()}")
                        }
                        positions.forEach { position ->
                            val state = states.getValue(position)
                            controllers.teamView(position).applyState(state.settings, state.shown)
                        }
                    }
                }
                positions.forEach { position ->
                    route("/${position.name}") { setupController(controllers.teamView(position)) }
                }
                get("/teams") { call.respond(getTeams()) }
                get("/usage_stats") {
                    val entry = controllers.getWidgetStats().entries["teamView"] as? WidgetUsageStatisticsEntry.PerTeam
                    call.respond(entry ?: WidgetUsageStatisticsEntry.PerTeam(emptyMap()))
                }
            }
        }
        setupTeamViews("teamView", TeamViewPosition.SINGLE)
        setupTeamViews("teamPVP", TeamViewPosition.PVP_TOP, TeamViewPosition.PVP_BOTTOM)
        setupTeamViews(
            "splitScreen",
            TeamViewPosition.TOP_LEFT,
            TeamViewPosition.TOP_RIGHT,
            TeamViewPosition.BOTTOM_LEFT,
            TeamViewPosition.BOTTOM_RIGHT
        )
        route("/fullScreenClock") { setupController(controllers.fullScreenClock) }
        route("/teamLocator") { setupController(controllers.locator) }


        route("/advertisement") { setupController(controllers.advertisement) }
        route("/picture") { setupController(controllers.picture) }
        route("/title") {
            setupController(controllers.title)
            get("/templates") {
                run {
                    val mediaDirectoryFile = Config.mediaDirectory.toFile()
                    call.respond(mediaDirectoryFile.walkTopDown()
                        .filter { it.isFile && it.name.endsWith(".svg") }
                        .map { it.relativeTo(mediaDirectoryFile).path }.toList()
                    )
                }
            }
        }
        route("/tickerMessage") { setupController(controllers.tickerMessage) }
        route("/analytics") { setupAnalytics() }

        route("/teamSpotlight") { setupSpotlight() }

        route("/users") { setupUserRouting(controllers.userController) }

        configureDefaultConfigRouting(
            Config.cdsSettings.settingsPath,
            Config.cdsSettings.advancedJsonPath,
            Config.visualConfigFile,
            Config.cdsSettings.customFieldsCsvPath,
            Config.cdsSettings.orgCustomFieldsCsvPath,
            { dataBus.contestInfoFlow },
            sanitizeSettings = Config.cdsSettings::validateAndSanitizeSettingsCredentials,
            onSettingsReload = Config.serverSettings::requestReload,
            authEnabled = { !Config.authDisabled },
        )

        route("/media") {
            get {
                run {
                    val mediaDirectoryFile = Config.mediaDirectory.toFile()
                    call.respond(
                        mediaDirectoryFile.walkTopDown()
                            .filter { it.isFile }.map { it.relativeTo(mediaDirectoryFile).path }.toList()
                    )
                }
            }

            post("/upload") {
                call.adminApiAction {
                    val uploadedFileUrls = mutableListOf<String>()
                    val multipart = call.receiveMultipart()
                    multipart.forEachPart { partData ->
                        if (partData is PartData.FileItem) {
                            val file = Config.mediaDirectory.resolve(partData.storeName).toFile()
                            partData.provider().copyAndClose(file.writeChannel())
                            uploadedFileUrls += partData.storeName
                        }
                    }
                    uploadedFileUrls
                }
            }
        }
        get("/usage_stats") {
            call.respond(controllers.getWidgetStats())
        }
    }
    route("/social") {
        setupSocial()
    }
}

private val PartData.FileItem.storeName: String
    get() {
        return this.originalFileName!!.replace("[^\\w.]".toRegex(), "_")
    }
