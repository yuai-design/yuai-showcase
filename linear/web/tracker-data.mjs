/**
 * In-memory Linear-style Tracker source for the multi-target Yuai showcase.
 * Implements all queries and commands declared in `app/main.yuai`.
 */
export function createTrackerSource() {
  const projects = [
    { id: "core", name: "Core Engine", key: "ENG", icon: "⚡" },
    { id: "design", name: "Design System", key: "DES", icon: "🎨" },
    { id: "mobile", name: "Mobile Apps", key: "MOB", icon: "📱" },
  ];

  let nextId = 107;
  let nextCommentId = 205;

  const issues = [
    {
      id: "101",
      key: "ENG-101",
      projectId: "core",
      title: "Support lazy derived signals in VM",
      description:
        "Defer recomputation of derived signals until read during render so unused computed values do zero work.",
      status: "In Progress",
      priority: "Urgent",
      assignee: "Stephen",
      tags: ["vm", "perf"],
    },
    {
      id: "102",
      key: "ENG-102",
      projectId: "core",
      title: "Add stream cache eviction on Unsubscribe",
      description:
        "Ensure stream values are purged from the VM cache when a component unmounts to prevent memory growth.",
      status: "Done",
      priority: "High",
      assignee: "Manil",
      tags: ["vm", "streaming"],
    },
    {
      id: "103",
      key: "ENG-103",
      projectId: "core",
      title: "Harden URL & CSS custom property sanitization",
      description:
        "Block javascript:/vbscript:/data: URLs and CSS injection payloads in both core HTML renderer and target-web.",
      status: "Review",
      priority: "High",
      assignee: "Charmaine",
      tags: ["security"],
    },
    {
      id: "104",
      key: "DES-104",
      projectId: "design",
      title: "Unify Divider primitive across Web, iOS, and Android",
      description:
        "Promote Divider to a first-class portable primitive so separators render natively as <hr>, SwiftUI Divider, and Compose HorizontalDivider.",
      status: "In Progress",
      priority: "Medium",
      assignee: "Charmaine",
      tags: ["primitives", "design-system"],
    },
    {
      id: "105",
      key: "MOB-105",
      projectId: "mobile",
      title: "Native ios::NavigationStack and Picker controls",
      description:
        "Render NavigationStack, Picker for Select/Option, and Form submit forwarding in yuai-target-swiftui.",
      status: "Backlog",
      priority: "Urgent",
      assignee: "Stephen",
      tags: ["ios", "swiftui"],
    },
    {
      id: "106",
      key: "MOB-106",
      projectId: "mobile",
      title: "Material 3 TopAppBar and FilterChip bindings",
      description:
        "Wire material3::TopAppBar, FilterChip, Card, and FloatingActionButton in yuai-target-compose.",
      status: "Backlog",
      priority: "Medium",
      assignee: "Manil",
      tags: ["android", "compose"],
    },
  ];

  const comments = [
    {
      id: "201",
      issueId: "101",
      author: "Stephen",
      body: "Benchmarked dirty-flag propagation — cuts redundant evals by ~60% on large lists.",
      createdAt: "2h ago",
    },
    {
      id: "202",
      issueId: "101",
      author: "Manil",
      body: "Looks clean! Let's make sure transitive derived dependencies also mark dirty.",
      createdAt: "1h ago",
    },
    {
      id: "203",
      issueId: "104",
      author: "Charmaine",
      body: "Added Divider to PORTABLE_PRIMITIVES, dom.mjs, SwiftUI, and Jetpack Compose.",
      createdAt: "35m ago",
    },
    {
      id: "204",
      issueId: "105",
      author: "Stephen",
      body: "Tested on iPhone Simulator — NavigationStack title bar looks native.",
      createdAt: "12m ago",
    },
  ];

  function enrichIssue(issue) {
    return {
      ...issue,
      tags: [...issue.tags],
      commentCount: comments.filter((c) => c.issueId === issue.id).length,
    };
  }

  function projectKey(projectId) {
    return projects.find((p) => p.id === projectId)?.key || "ISS";
  }

  return {
    Tracker: {
      queries: {
        projects() {
          return projects.map((p) => ({
            ...p,
            openCount: issues.filter(
              (i) => i.projectId === p.id && i.status !== "done",
            ).length,
          }));
        },

        issues({ projectId = "all", status = "all", search = "", urgentOnly = false } = {}) {
          const q = String(search || "").trim().toLowerCase();
          return issues
            .filter((i) => projectId === "all" || i.projectId === projectId)
            .filter((i) => status === "all" || i.status === status)
            .filter(
              (i) => !urgentOnly || i.priority === "urgent" || i.priority === "high",
            )
            .filter(
              (i) =>
                !q ||
                i.title.toLowerCase().includes(q) ||
                i.key.toLowerCase().includes(q) ||
                i.description.toLowerCase().includes(q) ||
                i.assignee.toLowerCase().includes(q) ||
                i.tags.some((t) => t.toLowerCase().includes(q)),
            )
            .map(enrichIssue);
        },

        comments({ issueId }) {
          return comments.filter((c) => c.issueId === String(issueId));
        },
      },

      commands: {
        createIssue({ projectId = "core", title = "", description = "", priority = "medium", assignee = "Unassigned", tags = "" }) {
          const cleanTitle = String(title).trim();
          if (!cleanTitle) {
            throw new Error("Title is required");
          }
          const id = String(nextId++);
          const parsedTags = String(tags || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
          const created = {
            id,
            key: `${projectKey(projectId)}-${id}`,
            projectId,
            title: cleanTitle,
            description: String(description || "").trim(),
            status: "todo",
            priority: priority || "medium",
            assignee: assignee || "Unassigned",
            tags: parsedTags,
          };
          issues.unshift(created);
          return enrichIssue(created);
        },

        updateIssue({ id, status, priority, assignee }) {
          const item = issues.find((i) => i.id === String(id));
          if (!item) throw new Error(`Issue ${id} not found`);
          if (status) item.status = status;
          if (priority) item.priority = priority;
          if (assignee) item.assignee = assignee;
          return null;
        },

        addTag({ id, tag }) {
          const item = issues.find((i) => i.id === String(id));
          if (!item) throw new Error(`Issue ${id} not found`);
          const clean = String(tag || "").trim();
          if (clean && !item.tags.includes(clean)) {
            item.tags.push(clean);
          }
          return null;
        },

        removeTag({ id, tag }) {
          const item = issues.find((i) => i.id === String(id));
          if (!item) throw new Error(`Issue ${id} not found`);
          item.tags = item.tags.filter((t) => t !== tag);
          return null;
        },

        addComment({ issueId, author = "You", body = "" }) {
          const cleanBody = String(body || "").trim();
          if (!cleanBody) throw new Error("Comment body cannot be empty");
          const created = {
            id: String(nextCommentId++),
            issueId: String(issueId),
            author: String(author || "You"),
            body: cleanBody,
            createdAt: "just now",
          };
          comments.push(created);
          return created;
        },
      },
    },
  };
}
