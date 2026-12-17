import SwiftUI

private final class LinearStore {
    var projects: [[String: Any]] = [
        ["id": "core", "name": "Core Engine", "key": "ENG", "icon": "⚡"],
        ["id": "design", "name": "Design System", "key": "DES", "icon": "🎨"],
        ["id": "mobile", "name": "Mobile Apps", "key": "MOB", "icon": "📱"],
    ]

    var nextIssueId = 107
    var nextCommentId = 205

    var issues: [[String: Any]] = [
        [
            "id": "101",
            "key": "ENG-101",
            "projectId": "core",
            "title": "Support lazy derived signals in VM",
            "description": "Defer recomputation of derived signals until read during render so unused computed values do zero work.",
            "status": "In Progress",
            "priority": "Urgent",
            "assignee": "Stephen",
            "tags": ["vm", "perf"],
        ],
        [
            "id": "102",
            "key": "ENG-102",
            "projectId": "core",
            "title": "Add stream cache eviction on Unsubscribe",
            "description": "Ensure stream values are purged from the VM cache when a component unmounts.",
            "status": "Done",
            "priority": "High",
            "assignee": "Manil",
            "tags": ["vm", "streaming"],
        ],
        [
            "id": "103",
            "key": "ENG-103",
            "projectId": "core",
            "title": "Harden URL & CSS custom property sanitization",
            "description": "Block javascript:/vbscript:/data: URLs and CSS injection payloads in HTML renderer and target-web.",
            "status": "Review",
            "priority": "High",
            "assignee": "Charmaine",
            "tags": ["security"],
        ],
        [
            "id": "104",
            "key": "DES-104",
            "projectId": "design",
            "title": "Unify Divider primitive across Web, iOS, and Android",
            "description": "Render Divider natively as <hr>, SwiftUI Divider, and Compose HorizontalDivider.",
            "status": "In Progress",
            "priority": "Medium",
            "assignee": "Charmaine",
            "tags": ["primitives", "design-system"],
        ],
        [
            "id": "105",
            "key": "MOB-105",
            "projectId": "mobile",
            "title": "Native ios::NavigationStack and Picker controls",
            "description": "Render NavigationStack, Picker for Select/Option, and Form submit forwarding in yuai-target-swiftui.",
            "status": "Backlog",
            "priority": "Urgent",
            "assignee": "Stephen",
            "tags": ["ios", "swiftui"],
        ],
        [
            "id": "106",
            "key": "MOB-106",
            "projectId": "mobile",
            "title": "Material 3 TopAppBar and FilterChip bindings",
            "description": "Wire material3::TopAppBar, FilterChip, Card, and FloatingActionButton in yuai-target-compose.",
            "status": "Backlog",
            "priority": "Medium",
            "assignee": "Manil",
            "tags": ["android", "compose"],
        ],
    ]

    var comments: [[String: Any]] = [
        [
            "id": "201",
            "issueId": "101",
            "author": "Stephen",
            "body": "Benchmarked dirty-flag propagation — cuts redundant evals by ~60% on large lists.",
            "createdAt": "2h ago",
        ],
        [
            "id": "202",
            "issueId": "101",
            "author": "Manil",
            "body": "Looks clean! Let's make sure transitive derived dependencies also mark dirty.",
            "createdAt": "1h ago",
        ],
        [
            "id": "203",
            "issueId": "104",
            "author": "Charmaine",
            "body": "Added Divider to PORTABLE_PRIMITIVES, dom.mjs, SwiftUI, and Jetpack Compose.",
            "createdAt": "35m ago",
        ],
    ]

    func enrichIssue(_ issue: [String: Any]) -> [String: Any] {
        var copy = issue
        let id = (issue["id"] as? String) ?? ""
        copy["commentCount"] = comments.filter { ($0["issueId"] as? String) == id }.count
        return copy
    }

    func projectKey(_ projectId: String) -> String {
        for p in projects {
            if (p["id"] as? String) == projectId, let key = p["key"] as? String {
                return key
            }
        }
        return "ISS"
    }

    func buildSource() -> YuaiSource {
        YuaiSource(
            queries: [
                "projects": { [weak self] _ in
                    guard let self else { return [] }
                    return self.projects.map { p -> [String: Any] in
                        var copy = p
                        let pid = (p["id"] as? String) ?? ""
                        copy["openCount"] = self.issues.filter {
                            ($0["projectId"] as? String) == pid && ($0["status"] as? String) != "done"
                        }.count
                        return copy
                    }
                },
                "issues": { [weak self] args in
                    guard let self else { return [] }
                    let projectId = (args["projectId"] as? String) ?? "all"
                    let status = (args["status"] as? String) ?? "all"
                    let search = ((args["search"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                    let urgentOnly = (args["urgentOnly"] as? Bool) ?? false

                    return self.issues.filter { item in
                        if projectId != "all" && (item["projectId"] as? String) != projectId { return false }
                        if status != "all" && (item["status"] as? String) != status { return false }
                        if urgentOnly {
                            let prio = (item["priority"] as? String) ?? ""
                            if prio != "urgent" && prio != "high" { return false }
                        }
                        if !search.isEmpty {
                            let title = ((item["title"] as? String) ?? "").lowercased()
                            let key = ((item["key"] as? String) ?? "").lowercased()
                            let desc = ((item["description"] as? String) ?? "").lowercased()
                            let assignee = ((item["assignee"] as? String) ?? "").lowercased()
                            let tags = (item["tags"] as? [String]) ?? []
                            let tagMatch = tags.contains { $0.lowercased().contains(search) }
                            if !title.contains(search) && !key.contains(search) && !desc.contains(search) && !assignee.contains(search) && !tagMatch {
                                return false
                            }
                        }
                        return true
                    }.map { self.enrichIssue($0) }
                },
                "comments": { [weak self] args in
                    guard let self else { return [] }
                    let issueId = (args["issueId"] as? String) ?? ""
                    return self.comments.filter { ($0["issueId"] as? String) == issueId }
                },
            ],
            commands: [
                "createIssue": { [weak self] args in
                    guard let self else { return NSNull() }
                    let projectId = (args["projectId"] as? String) ?? "core"
                    let title = ((args["title"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !title.isEmpty else { return NSNull() }
                    let description = ((args["description"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                    let priority = (args["priority"] as? String) ?? "medium"
                    let assignee = (args["assignee"] as? String) ?? "Unassigned"
                    let tagsRaw = (args["tags"] as? String) ?? ""
                    let tags = tagsRaw.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }

                    let id = String(self.nextIssueId)
                    self.nextIssueId += 1
                    let created: [String: Any] = [
                        "id": id,
                        "key": "\(self.projectKey(projectId))-\(id)",
                        "projectId": projectId,
                        "title": title,
                        "description": description,
                        "status": "todo",
                        "priority": priority,
                        "assignee": assignee,
                        "tags": tags,
                    ]
                    self.issues.insert(created, at: 0)
                    return self.enrichIssue(created)
                },
                "updateIssue": { [weak self] args in
                    guard let self else { return NSNull() }
                    let id = (args["id"] as? String) ?? ""
                    if let idx = self.issues.firstIndex(where: { ($0["id"] as? String) == id }) {
                        if let s = args["status"] as? String, !s.isEmpty { self.issues[idx]["status"] = s }
                        if let p = args["priority"] as? String, !p.isEmpty { self.issues[idx]["priority"] = p }
                        if let a = args["assignee"] as? String, !a.isEmpty { self.issues[idx]["assignee"] = a }
                    }
                    return NSNull()
                },
                "addTag": { [weak self] args in
                    guard let self else { return NSNull() }
                    let id = (args["id"] as? String) ?? ""
                    let tag = ((args["tag"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                    if !tag.isEmpty, let idx = self.issues.firstIndex(where: { ($0["id"] as? String) == id }) {
                        var tags = (self.issues[idx]["tags"] as? [String]) ?? []
                        if !tags.contains(tag) {
                            tags.append(tag)
                            self.issues[idx]["tags"] = tags
                        }
                    }
                    return NSNull()
                },
                "removeTag": { [weak self] args in
                    guard let self else { return NSNull() }
                    let id = (args["id"] as? String) ?? ""
                    let tag = (args["tag"] as? String) ?? ""
                    if let idx = self.issues.firstIndex(where: { ($0["id"] as? String) == id }) {
                        var tags = (self.issues[idx]["tags"] as? [String]) ?? []
                        tags.removeAll { $0 == tag }
                        self.issues[idx]["tags"] = tags
                    }
                    return NSNull()
                },
                "addComment": { [weak self] args in
                    guard let self else { return NSNull() }
                    let issueId = (args["issueId"] as? String) ?? ""
                    let author = (args["author"] as? String) ?? "You"
                    let body = ((args["body"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !body.isEmpty else { return NSNull() }
                    let id = String(self.nextCommentId)
                    self.nextCommentId += 1
                    let comment: [String: Any] = [
                        "id": id,
                        "issueId": issueId,
                        "author": author,
                        "body": body,
                        "createdAt": "just now",
                    ]
                    self.comments.append(comment)
                    return comment
                },
            ]
        )
    }
}

@main
struct LinearYuaiApp: App {
    @StateObject private var host: YuaiHost

    init() {
        let store = LinearStore()
        let bundleData: Data
        if let url = Bundle.main.url(forResource: "main", withExtension: "ybc"),
           let data = try? Data(contentsOf: url) {
            bundleData = data
        } else {
            fatalError("Missing main.ybc in app bundle")
        }

        _host = StateObject(wrappedValue: YuaiHost(
            bundleData: bundleData,
            route: "/",
            sources: ["Tracker": store.buildSource()]
        ))
    }

    var body: some Scene {
        WindowGroup {
            YuaiRootView(host: host)
        }
    }
}
