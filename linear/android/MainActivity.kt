package design.yuai.showcase.linear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import design.yuai.source.YuaiHost
import design.yuai.source.YuaiRoute
import design.yuai.source.yuaiSource
import design.yuai.source.yuaiSources
import design.yuai.target.compose.YuaiComposeTarget
import design.yuai.target.compose.YuaiRootView

/**
 * Native Android Jetpack Compose host for the Linear-style Yuai showcase (`app/main.yuai`).
 * Runs the exact same compiled `main.ybc` bytecode as Web and iOS, rendering `material3::TopAppBar`,
 * `DropdownMenu`, `HorizontalDivider`, and adaptive Material 3 layouts natively.
 */
class MainActivity : ComponentActivity() {
    private lateinit var host: YuaiHost

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val projects = listOf(
            mapOf("id" to "core", "name" to "Core Engine", "key" to "ENG", "icon" to "⚡"),
            mapOf("id" to "design", "name" to "Design System", "key" to "DES", "icon" to "🎨"),
            mapOf("id" to "mobile", "name" to "Mobile Apps", "key" to "MOB", "icon" to "📱"),
        )

        var nextIssueId = 107
        var nextCommentId = 205

        val issues = mutableListOf(
            mutableMapOf<String, Any>(
                "id" to "101", "key" to "ENG-101", "projectId" to "core",
                "title" to "Support lazy derived signals in VM",
                "description" to "Defer recomputation of derived signals until read during render.",
                "status" to "In Progress", "priority" to "Urgent", "assignee" to "Stephen",
                "tags" to mutableListOf("vm", "perf"),
            ),
            mutableMapOf<String, Any>(
                "id" to "102", "key" to "ENG-102", "projectId" to "core",
                "title" to "Add stream cache eviction on Unsubscribe",
                "description" to "Purge stream values from the VM cache when a component unmounts.",
                "status" to "Done", "priority" to "High", "assignee" to "Manil",
                "tags" to mutableListOf("vm", "streaming"),
            ),
            mutableMapOf<String, Any>(
                "id" to "104", "key" to "DES-104", "projectId" to "design",
                "title" to "Unify Divider primitive across Web, iOS, and Android",
                "description" to "Render Divider as <hr>, SwiftUI Divider, and Compose HorizontalDivider.",
                "status" to "In Progress", "priority" to "Medium", "assignee" to "Charmaine",
                "tags" to mutableListOf("primitives", "design-system"),
            ),
            mutableMapOf<String, Any>(
                "id" to "106", "key" to "MOB-106", "projectId" to "mobile",
                "title" to "Material 3 TopAppBar and FilterChip bindings",
                "description" to "Wire material3::TopAppBar, FilterChip, Card, and FAB in yuai-target-compose.",
                "status" to "Backlog", "priority" to "Medium", "assignee" to "Manil",
                "tags" to mutableListOf("android", "compose"),
            ),
        )

        val comments = mutableListOf(
            mutableMapOf<String, Any>(
                "id" to "201", "issueId" to "101", "author" to "Maya",
                "body" to "Benchmarked dirty-flag propagation — cuts redundant evals by ~60%.",
                "createdAt" to "2h ago",
            ),
        )

        fun enrich(issue: Map<String, Any>): Map<String, Any> {
            val id = issue["id"].toString()
            return issue + mapOf("commentCount" to comments.count { it["issueId"] == id })
        }

        val bundleBytes = assets.open("main.ybc").use { it.readBytes() }
        val sources = yuaiSources {
            this["Tracker"] = yuaiSource {
                query("projects") { _ ->
                    projects.map { p ->
                        val pid = p["id"].toString()
                        p + mapOf("openCount" to issues.count { it["projectId"] == pid && it["status"] != "done" })
                    }
                }
                query("issues") { args ->
                    val projectId = (args["projectId"] as? String) ?: "all"
                    val status = (args["status"] as? String) ?: "all"
                    val search = (args["search"] as? String).orEmpty().trim().lowercase()
                    val urgentOnly = (args["urgentOnly"] as? Boolean) ?: false
                    issues.filter { item ->
                        (projectId == "all" || item["projectId"] == projectId) &&
                            (status == "all" || item["status"] == status) &&
                            (!urgentOnly || item["priority"] == "urgent" || item["priority"] == "high") &&
                            (search.isEmpty() ||
                                item["title"].toString().lowercase().contains(search) ||
                                item["key"].toString().lowercase().contains(search) ||
                                item["assignee"].toString().lowercase().contains(search))
                    }.map { enrich(it) }
                }
                query("comments") { args ->
                    val issueId = args["issueId"]?.toString().orEmpty()
                    comments.filter { it["issueId"] == issueId }
                }
                command("createIssue") { args ->
                    val projectId = (args["projectId"] as? String) ?: "core"
                    val title = (args["title"] as? String).orEmpty().trim()
                    if (title.isEmpty()) error("Title is required")
                    val id = (nextIssueId++).toString()
                    val keyPrefix = projects.firstOrNull { it["id"] == projectId }?.get("key") ?: "ISS"
                    val tags = (args["tags"] as? String).orEmpty()
                        .split(",").map { it.trim() }.filter { it.isNotEmpty() }.toMutableList()
                    val created = mutableMapOf<String, Any>(
                        "id" to id,
                        "key" to "$keyPrefix-$id",
                        "projectId" to projectId,
                        "title" to title,
                        "description" to (args["description"] as? String).orEmpty().trim(),
                        "status" to "todo",
                        "priority" to ((args["priority"] as? String) ?: "medium"),
                        "assignee" to ((args["assignee"] as? String) ?: "Unassigned"),
                        "tags" to tags,
                    )
                    issues.add(0, created)
                    enrich(created)
                }
                command("updateIssue") { args ->
                    val id = args["id"]?.toString()
                    val item = issues.firstOrNull { it["id"] == id }
                    if (item != null) {
                        (args["status"] as? String)?.takeIf { it.isNotEmpty() }?.let { item["status"] = it }
                        (args["priority"] as? String)?.takeIf { it.isNotEmpty() }?.let { item["priority"] = it }
                        (args["assignee"] as? String)?.takeIf { it.isNotEmpty() }?.let { item["assignee"] = it }
                    }
                    null
                }
                command("addTag") { args ->
                    val id = args["id"]?.toString()
                    val tag = (args["tag"] as? String).orEmpty().trim()
                    val item = issues.firstOrNull { it["id"] == id }
                    @Suppress("UNCHECKED_CAST")
                    val tags = item?.get("tags") as? MutableList<String>
                    if (tags != null && tag.isNotEmpty() && !tags.contains(tag)) tags.add(tag)
                    null
                }
                command("removeTag") { args ->
                    val id = args["id"]?.toString()
                    val tag = (args["tag"] as? String).orEmpty()
                    val item = issues.firstOrNull { it["id"] == id }
                    @Suppress("UNCHECKED_CAST")
                    (item?.get("tags") as? MutableList<String>)?.remove(tag)
                    null
                }
                command("addComment") { args ->
                    val issueId = args["issueId"]?.toString().orEmpty()
                    val author = (args["author"] as? String) ?: "You"
                    val body = (args["body"] as? String).orEmpty().trim()
                    if (body.isEmpty()) error("Comment body cannot be empty")
                    val created = mutableMapOf<String, Any>(
                        "id" to (nextCommentId++).toString(),
                        "issueId" to issueId,
                        "author" to author,
                        "body" to body,
                        "createdAt" to "just now",
                    )
                    comments.add(created)
                    created
                }
            }
        }

        host = YuaiHost(
            bundleBytes = bundleBytes,
            route = YuaiRoute("/"),
            target = YuaiComposeTarget.defaultTarget(
                scheme = "dark",
                widthDp = 412,
            ),
            sources = sources,
        )

        setContent {
            val isDark = isSystemInDarkTheme()
            val widthDp = LocalConfiguration.current.screenWidthDp
            LaunchedEffect(isDark, widthDp) {
                host.setTarget(
                    YuaiComposeTarget.defaultTarget(
                        scheme = if (isDark) "dark" else "light",
                        widthDp = widthDp,
                    )
                )
            }
            MaterialTheme(colorScheme = if (isDark) darkColorScheme() else lightColorScheme()) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    YuaiRootView(host = host)
                }
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        host.close()
    }
}
