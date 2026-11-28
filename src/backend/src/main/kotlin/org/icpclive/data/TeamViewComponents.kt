package org.icpclive.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json
import org.icpclive.api.TeamViewComponent
import java.net.URI
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.StandardCopyOption.ATOMIC_MOVE
import java.nio.file.StandardCopyOption.REPLACE_EXISTING
import kotlin.io.path.notExists
import kotlin.io.path.readText
import kotlin.io.path.writeText

private val catalogJson = Json { prettyPrint = true }

private fun validateComponents(entries: List<TeamViewComponent>) {
    require(entries.distinctBy { it.id }.size == entries.size) { "Component IDs must be unique" }
    for (entry in entries) {
        require(entry.id.isNotBlank() && entry.name.isNotBlank()) { "Each component needs an ID and a name" }
        val url = URI.create(entry.url)
        require((url.scheme?.lowercase() in setOf("http", "https") && url.host != null && url.userInfo == null) ||
            (url.scheme == null && url.rawAuthority == null && url.normalize().path.startsWith("/media/") &&
                url.path.split('/').none { it == ".." })) {
            "Component URLs must be HTTP(S) or a path under /media/"
        }
        for ((layout, rect) in entry.layouts) {
            require(layout in setOf("single", "pvp", "split")) { "Unknown Team View layout: $layout" }
            require(rect.x >= 0 && rect.y >= 0 && rect.width > 0 && rect.height > 0 &&
                rect.x + rect.width <= 100 && rect.y + rect.height <= 100) {
                "Component ${entry.name} must fit inside the $layout canvas"
            }
        }
    }
}

class TeamViewComponents(private val file: Path) {
    private val current = MutableStateFlow(
        if (file.notExists()) emptyList() else catalogJson.decodeFromString<List<TeamViewComponent>>(file.readText())
            .also(::validateComponents)
    )
    val entries = current.asStateFlow()

    @Synchronized
    fun add(component: TeamViewComponent) = save(current.value + component)

    @Synchronized
    fun edit(id: String, component: TeamViewComponent) {
        require(component.id == id && current.value.any { it.id == id }) { "Unknown component: $id" }
        save(current.value.map { if (it.id == id) component else it })
    }

    @Synchronized
    fun move(id: String, neighbor: String, after: Boolean) {
        val component = requireNotNull(current.value.find { it.id == id }) { "Unknown component: $id" }
        val ordered = current.value.filterNot { it.id == id }.toMutableList()
        val index = ordered.indexOfFirst { it.id == neighbor }
        require(index >= 0) { "Invalid ordering target: $neighbor" }
        ordered.add(if (after) index + 1 else index, component)
        save(ordered)
    }

    @Synchronized
    fun remove(id: String) {
        save(current.value.filterNot { it.id == id })
    }

    @Synchronized
    fun save(entries: List<TeamViewComponent>) {
        validateComponents(entries)
        val temporary = Files.createTempFile(file.parent, ".team-view-components-", ".json")
        try {
            temporary.writeText(catalogJson.encodeToString(entries))
            Files.move(temporary, file, ATOMIC_MOVE, REPLACE_EXISTING)
            current.value = entries
        } finally {
            Files.deleteIfExists(temporary)
        }
    }
}
