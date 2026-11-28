package org.icpclive.api

import kotlinx.serialization.Serializable

@Serializable
data class ComponentRectangle(val x: Double, val y: Double, val width: Double, val height: Double)

@Serializable
data class TeamViewComponent(
    val id: String,
    val name: String,
    val url: String,
    val layouts: Map<String, ComponentRectangle>,
)

@Serializable
data class PlacedTeamViewComponent(val id: String, val name: String, val url: String, val rect: ComponentRectangle)
