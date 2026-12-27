// Kriri Product Releases & Changelog
// Only features and capabilities that are actually implemented in Kriri

export const releases = [
  {
    id: "kriri-v2",
    date: "December 28, 2026",
    version: "v2.0.0",
    categories: ["features", "polish", "fixes"],
    title: "Kriri v2 Public Site, Storage Quotas & Bulk Triage",
    shortTitle: "Kriri v2 & Storage Quotas",
    summary:
      "A complete refresh of Kriri's public site and Pricing experience, crisp vector motion graphics across Light and Dark modes, enforced 250 MB per-user storage quotas, and bulk selection in Tasks and Projects.",
    sections: [
      {
        title: "Redesigned Public Site & Transparent Pricing",
        content:
          "Rebuilt Home, Features, Pricing, About, Changelog, Contact, Careers, Privacy, Terms, Login, Register, and 404 in Plus Jakarta Sans with BoardUI components, interactive hero tabs, and an honest $0 preview Pricing page grounded in published file limits instead of vague unlimited claims.",
      },
      {
        title: "250 MB Per-User Storage Quota",
        content:
          "Added server-side per-user storage quota enforcement (250 MB default, 5 MB max per project resource) with per-uploader usage tracking, HTTP 413 feedback when a limit is reached, and storage usage summaries returned on uploads.",
      },
      {
        title: "Tasks & Projects Bulk Selection",
        content:
          "Added multi-row selection controls across Tasks and Projects list views to make batch triage and cleanup faster.",
      },
      {
        title: "Crisp SVG Vector Motion",
        content:
          "Replaced canvas animations with resolution-independent SVG Lottie animations across Home, Features, and About that dynamically swap between Light and Dark themes, trigger on scroll, and honor reduced-motion settings.",
      },
    ],
    polish: [
      "Smoothed section transitions and radial glows with faint cosine-eased gradients across both Light and Dark themes.",
      "Moved theme switching to a borderless icon toggle in the footer and added a rounded mobile navigation drawer.",
      "Added iPhone safe-area padding and removed full-screen fixed overlays on Login, Register, and 404 for smoother mobile Safari scrolling.",
      "Enabled animated sprint connector arrows on mobile Features view and justified editorial text alignment on About.",
      "Added generous vertical padding to Pricing allowance cards and FAQ accordion rows across mobile and desktop.",
    ],
    fixes: [
      "Locked public marketing CTA buttons to Warm Coral (#D4450E) so saved workspace accent preferences never bleed onto public pages.",
      "Fixed FAQ accordion question text inheriting coral tint on Pricing and locked hover/active states to primary foreground color.",
      "Centered SignIn and SignUp cards symmetrically across desktop, tablet, and mobile viewports.",
      "Hid the duplicate dark-mode logo box inside the auth card and hardened instant mobile header/status-bar color updates on theme toggles.",
    ],
  },
  {
    id: "emails-brand-prelaunch",
    date: "December 26, 2026",
    version: "v1.9.0",
    categories: ["features", "polish", "fixes"],
    title: "Transactional Emails, Brand Refresh & Pre-Launch Polish",
    shortTitle: "Emails & Brand Refresh",
    summary:
      "Introduced the final Kriri ring lockup across web and email, added automated email notifications for key team events, wired the live contact form, and resolved pre-launch audit items.",
    sections: [
      {
        title: "Automated Workspace Emails",
        content:
          "Added transactional emails for welcome onboarding, task assignments, @mentions, and account deletion confirmations with matching dark and light lockup assets.",
      },
      {
        title: "Unified Kriri Brand Lockup",
        content:
          "Rolled out the 20px Kriri ring lockup and updated favicons consistently across headers, footers, authentication screens, and outbound email footers.",
      },
      {
        title: "Live Contact & Accessibility Pass",
        content:
          "Connected the public contact form directly to email delivery alongside pre-launch accessibility, compliance, and third-party license updates.",
      },
    ],
    polish: [
      "Removed duplicate brand wordmarks from headers and footers for cleaner spacing.",
      "Cleaned up dead assets and unused settings components across the frontend.",
    ],
    fixes: [
      "Addressed 12 security and performance audit findings across backend and settings flows.",
      "Hid the duplicate danger section label inside account settings.",
    ],
  },
  {
    id: "resources-updates-milestones",
    date: "December 21, 2026",
    version: "v1.8.0",
    categories: ["features", "polish", "fixes"],
    title: "Project Resources, Status Updates & Inline Milestones",
    shortTitle: "Resources & Updates",
    summary:
      "Expanded every project into a living hub with attached document resources, structured status updates, inline milestone editing, custom project icons and colors, and upgraded workspace controls.",
    sections: [
      {
        title: "Project Resources & Attachments",
        content:
          "Attach PDFs, Markdown specs, documents, spreadsheets, and images directly inside each project, complete with server-side file type validation and size limits.",
      },
      {
        title: "Project Status Updates",
        content:
          "Publish structured status updates right inside project details, highlighted by a dedicated Latest Update summary card alongside project health.",
      },
      {
        title: "Inline Milestones & Customization",
        content:
          "Edit project titles, summaries, and milestones inline, choose custom project icons and colors, and organize teams faster with upgraded workspace controls.",
      },
    ],
    polish: [
      "Upgraded agent composer menus and added a clear setup card when workspace configuration is incomplete.",
      "Improved mobile layouts across project and issue detail screens.",
      "Added SPA fallback routing for clean direct navigation on every route.",
    ],
    fixes: [
      "Aligned sign-up username validation to a 4-character minimum against the live API endpoint.",
      "Upgraded authentication libraries and added verification guards around destructive organization actions.",
    ],
  },
  {
    id: "navigation-speed-dependencies",
    date: "November 25, 2026",
    version: "v1.7.0",
    categories: ["features", "polish", "fixes"],
    title: "Navigation Speed, Dependencies & Team UX Overhaul",
    shortTitle: "Speed & Dependencies",
    summary:
      "Overhauled navigation speed and state management for instant route switching, launched the AI Project Assistant and dedicated Task Details page, expanded subtasks and dependencies, and improved team member clarity.",
    sections: [
      {
        title: "Balanced State & Cache-First Navigation",
        content:
          "Replaced heavy mounted view trees with reactive store caching so moving between Projects, Tasks, and Analytics feels instant without stale UI state.",
      },
      {
        title: "AI Project Assistant & Dedicated Task Details",
        content:
          "Added the workspace Agent view and backend assistant workflows alongside a dedicated Task Details route for deeper task context, subtasks, and checklists.",
      },
      {
        title: "Dependencies & Member Disambiguation",
        content:
          "Expanded task and project dependency controls, clarified duplicate member names across team pickers, and streamlined team management workflows.",
      },
      {
        title: "Board & Real-Time Resilience",
        content:
          "Optimized list and Kanban rendering performance, added touch-friendly tooltips, and strengthened live sync recovery across reconnects.",
      },
    ],
    polish: [
      "Synchronized project status schemas consistently across views and API responses.",
      "Upgraded analytics telemetry dependency to keep diagnostics current.",
    ],
    fixes: [
      "Resolved UI rendering bottlenecks on large task lists and board columns.",
      "Fixed subtle touch interaction issues with tooltips on tablet and mobile devices.",
    ],
  },
  {
    id: "mobile-overhaul-hardening",
    date: "October 27, 2026",
    version: "v1.6.0",
    categories: ["features", "polish", "fixes"],
    title: "Mobile Responsive Overhaul & Security Hardening",
    shortTitle: "Mobile & Hardening",
    summary:
      "Delivered a broad mobile responsiveness sweep across core workspace views alongside real-time security improvements and production codebase cleanup.",
    sections: [
      {
        title: "Mobile Responsive Workspace",
        content:
          "Reworked layouts, spacing, and controls across core authenticated routes so tasks, projects, and boards remain comfortable on narrow phone screens.",
      },
      {
        title: "Real-Time Security & Audit Fixes",
        content:
          "Hardened live event authorization, resolved audit review findings, and tightened UI styling consistency across dark and light surfaces.",
      },
    ],
    polish: [
      "Removed dead code, unused blocks, and unreferenced imports across the application.",
      "Tightened production directory structure and documentation hygiene.",
    ],
    fixes: [
      "Addressed security hardening findings on real-time socket updates and route handlers.",
    ],
  },
  {
    id: "project-identifiers-routing",
    date: "October 16, 2026",
    version: "v1.5.0",
    categories: ["features", "polish", "fixes"],
    title: "Standardized Project IDs & Faster Route Loading",
    shortTitle: "Project IDs & Speed",
    summary:
      "Introduced standardized KRI project identifiers, launched the initial public Features, Pricing, and About pages, fixed personal workspace switching, removed artificial route delays, and expanded backend test coverage and bundle splitting.",
    sections: [
      {
        title: "Standardized Project Identifiers",
        content:
          "Projects now receive readable sequential identifiers formatted as KRI-INITIALS-N for quick reference in discussions, commits, and search.",
      },
      {
        title: "Public Marketing Pages",
        content:
          "Added dedicated initial Features, Pricing, and About pages alongside the public landing site and changelog.",
      },
      {
        title: "Faster Startup & Bundle Splitting",
        content:
          "Eliminated artificial loading delays, accelerated OAuth sign-in startup, and split vendor chunks for noticeably faster initial loads.",
      },
    ],
    polish: [
      "Expanded automated backend test coverage and analytics seed datasets.",
      "Switched route loading screens to a seamless dark presentation.",
    ],
    fixes: [
      "Fixed personal workspace switching bouncing users back to the previous organization.",
      "Replaced a lingering navigation label reference in the layout shell with the active route title.",
    ],
  },
  {
    id: "hairline-empty-states",
    date: "October 9, 2026",
    version: "v1.4.0",
    categories: ["features", "polish", "fixes"],
    title: "Empty-State Hairline Figures & Inbox Fixes",
    shortTitle: "Hairline Figures & Inbox",
    summary:
      "Added custom hairline illustrations for empty views, launched the Analytics view and refreshed notifications inbox UI, refactored the Projects page, and resolved a project creation crash.",
    sections: [
      {
        title: "Custom Hairline Illustrations",
        content:
          "Introduced subtle isometric hairline artwork across empty states so blank lists and views stay calm and intentional.",
      },
      {
        title: "Analytics, Inbox UI & Projects Refactor",
        content:
          "Shipped the initial Analytics workspace view and updated notifications/inbox controls while splitting the Projects page into cleaner, easier-to-maintain modules.",
      },
    ],
    polish: [
      "Cleaned up temporary root artifacts and test previews across the repository.",
    ],
    fixes: [
      "Fixed a crash triggered during project creation.",
    ],
  },
  {
    id: "kanban-boards",
    date: "October 8, 2026",
    version: "v1.3.0",
    categories: ["features", "polish", "fixes"],
    title: "Interactive Kanban Boards & Visual Workflows",
    shortTitle: "Interactive Kanban Boards",
    summary:
      "Introducing Kriri's visual workflow engine. Teams can now manage project lifecycles across interactive Kanban columns with drag-and-drop task transitions, granular priority triage, and instant optimistic updates.",
    sections: [
      {
        title: "Drag-and-Drop Pipeline",
        content:
          "Reorder tasks and transition work smoothly between stages: Todo, In Progress, In Review, and Done. Powered by responsive drag interactions with automatic state persistence.",
      },
      {
        title: "Inline Priority & Metadata Triage",
        content:
          "Assign priority levels (Urgent, High, Medium, Low), set target delivery dates, and allocate team members directly from task cards without opening nested dialogs.",
      },
      {
        title: "Keyboard-Driven Board Navigation",
        content:
          "Navigate, select, and move cards across columns entirely from the keyboard using Space to pick up and Arrow keys to place.",
      },
    ],
    polish: [
      "Added optimistic local state updates for instantaneous card movement between columns.",
      "Enhanced column hover contrast and visual drop indicator transitions.",
      "Introduced column card count badges that dynamically reflect active search filters.",
    ],
    fixes: [
      "Resolved task reordering glitch when quickly dragging multiple cards sequentially.",
      "Fixed status synchronization discrepancy between List view and Kanban swimlanes.",
      "Prevented unnecessary layout shifts and horizontal viewport snapping during card drag.",
    ],
  },
  {
    id: "activity-center",
    date: "September 24, 2026",
    version: "v1.2.0",
    categories: ["features", "polish", "fixes"],
    title: "Unified Activity Center & Notifications",
    shortTitle: "Unified Activity Center",
    summary:
      "Stay aligned on project momentum without leaving your workspace. The new Inbox view aggregates task assignments, status updates, and priority changes into a single chronological feed.",
    sections: [
      {
        title: "Unread Filtering & One-Click Triage",
        content:
          "Review changes that occurred while away from your desk. Filter to view only unread notifications, or clear the entire activity queue with a single click.",
      },
      {
        title: "Contextual Deep Linking",
        content:
          "Clicking any notification item deep-links directly to the relevant project and scrolls smoothly to the target task.",
      },
    ],
    polish: [
      "Added unread count badge in the workspace top navigation bar with real-time counter updates.",
      "Enhanced mobile slide-out drawer for quick notification review on smaller viewport widths.",
      "Configured keyboard shortcut (I) to immediately focus and open the Activity Center.",
    ],
    fixes: [
      "Fixed unread badge counter failing to decrement immediately after dismissing an item.",
      "Resolved duplicate WebSocket event listeners on rapid navigation transitions.",
      "Fixed relative timestamp calculations for notifications across timezone offsets.",
    ],
  },
  {
    id: "multi-tenant-workspaces",
    date: "September 5, 2026",
    version: "v1.1.0",
    categories: ["features", "polish", "fixes"],
    title: "Multi-Tenant Workspaces & Role-Based Access",
    shortTitle: "Multi-Tenant Workspaces",
    summary:
      "Engineered for growing organizations. Isolate workflows into distinct workspaces with dedicated project portfolios, team directories, and granular role permissions.",
    sections: [
      {
        title: "Organization Workspaces",
        content:
          "Switch seamlessly between distinct workspaces for engineering, design, and operations without logging out or losing context.",
      },
      {
        title: "Role-Based Access Control",
        content:
          "Enforce governance across Owners, Admins, and Members to protect project configurations and workspace-level settings.",
      },
      {
        title: "Authentication with Clerk",
        content:
          "Frictionless onboarding supporting Google OAuth, GitHub OAuth, and email credentials with just-in-time PostgreSQL user provisioning.",
      },
    ],
    polish: [
      "Built dedicated team management view with member search and role modification.",
      "Refined workspace switcher in the sidebar with instant keyboard search filtering.",
      "Polished onboarding invitation acceptance flow and redirect handling.",
    ],
    fixes: [
      "Automated database user and organization membership synchronization via Clerk webhooks to eliminate orphaned records.",
      "Hardened workspace invitation flows with automatic authorization checks.",
      "Fixed member role cache invalidation bug when permissions were updated in multi-tab sessions.",
    ],
  },
  {
    id: "task-management",
    date: "August 15, 2026",
    version: "v1.0.0",
    categories: ["features", "polish", "fixes"],
    title: "Multi-View Task Management & Universal Navigation",
    shortTitle: "Multi-View Task Management",
    summary:
      "The first official public release of Kriri: an ultra-fast, high-density project workspace engineered for speed, typographic clarity, and keyboard-first workflows.",
    sections: [
      {
        title: "Dual Task Views (List & Kanban)",
        content:
          "Switch instantaneously between spatial Kanban boards for sprint execution and high-density tabular Lists for backlog grooming and bulk inspection.",
      },
      {
        title: "Global Command Palette (⌘K)",
        content:
          "Universal search across all tasks, projects, and navigation routes. Execute actions and jump across pages from anywhere with a single keystroke.",
      },
      {
        title: "Pitch-Black Swiss Design System",
        content:
          "Built around absolute black (#000000), 1px hairline borders, and calibrated typographic proportions to eliminate visual clutter and maximize focus.",
      },
    ],
    polish: [
      "Integrated global keyboard shortcut cheat sheet accessible anytime with '?'.",
      "Engineered responsive layout foundation for desktop, tablet, and mobile screens.",
      "Fine-tuned high-density typography and 1px hairline border consistency across all screens.",
    ],
    fixes: [
      "Constructed PostgreSQL relational database schema with cascade deletes and foreign key constraints.",
      "Fixed command palette autofocus issue when opened rapidly in WebKit/Safari.",
      "Resolved task list sorting reset on browser history navigation.",
    ],
  },
  {
    id: "dashboard-comments-shell",
    date: "Pre-v1.0 · Beta",
    version: "v0.4.0",
    categories: ["features", "polish"],
    title: "Dashboard, Task Comments & Public Shell",
    shortTitle: "Dashboard & Comments",
    summary:
      "Connected everyday team collaboration with task comment threads, a full Task Details dialog, the Workspace Dashboard overview, settings foundations, and the first public landing page.",
    sections: [
      {
        title: "Dashboard & Settings Foundations",
        content:
          "Added the Workspace Dashboard overview to surface active project status and recent activity alongside the initial Settings view for workspace preferences.",
      },
      {
        title: "Task Details Modal & Comments API",
        content:
          "Built the Task Details dialog with full editing controls backed by dedicated comment routes and controller logic for contextual discussions on tasks.",
      },
      {
        title: "Initial Public Landing Page",
        content:
          "Shipped the first public-facing landing page with product preview framing, feature highlights, and shared footer navigation.",
      },
    ],
    polish: [
      "Added reusable empty-state icons across blank views to keep lists legible before data is populated.",
      "Expanded API client helpers and motion timing tokens across interactive modals and pickers.",
    ],
  },
  {
    id: "projects-milestones-timeline",
    date: "Pre-v1.0 · Alpha",
    version: "v0.3.0",
    categories: ["features", "polish"],
    title: "Projects, Milestones, Timeline & Inline Pickers",
    shortTitle: "Projects & Timeline",
    summary:
      "Built the core project lifecycle with dedicated project and milestone APIs, project detail pages, the first horizontal Timeline view, creation modals, and reusable inline metadata pickers.",
    sections: [
      {
        title: "Projects & Milestones Lifecycle",
        content:
          "Implemented Projects listing, Project Details, and backend project and milestone endpoints covering creation, status tracking, health, progress, and target dates.",
      },
      {
        title: "List, Board & Timeline Renderers",
        content:
          "Created the modular List, Board, and horizontal Timeline renderers plus creation modals for projects and tasks so teams can inspect work from multiple angles.",
      },
      {
        title: "Reusable Inline Metadata Pickers",
        content:
          "Built dedicated pickers for status, priority, health, progress, lead, assignee, label, and dates to keep triage fast across tables and detail views.",
      },
    ],
    polish: [
      "Added avatar stacks and action tooltips across project list rows and cards.",
      "Unified picker positioning with a shared wrapper for cleaner keyboard and click handling.",
    ],
  },
  {
    id: "auth-onboarding-teams",
    date: "Pre-v1.0 · Auth & Teams",
    version: "v0.2.0",
    categories: ["features", "polish"],
    title: "Authentication, Onboarding & Team Directory",
    shortTitle: "Auth & Onboarding",
    summary:
      "Delivered the first end-to-end user entry flow with sign-in, sign-up, onboarding, authentication and webhook endpoints, protected workspace routing, and a team directory.",
    sections: [
      {
        title: "Login, Register & Onboarding Flows",
        content:
          "Built the Login, Register, and Onboarding screens paired with an Auth Showcase panel and backend authentication and webhook controllers.",
      },
      {
        title: "Workspace Members & Team View",
        content:
          "Created workspace API routes, the Team directory page, member pickers, and user hover cards to support multi-member workspaces from the start.",
      },
    ],
    polish: [
      "Added avatar helper utilities and consistent fallback initials across workspace views.",
      "Wired route guards and workspace checks so private pages require an active session.",
    ],
  },
  {
    id: "core-foundation",
    date: "Pre-v1.0 · Foundation",
    version: "v0.1.0",
    categories: ["features"],
    title: "Core App Shell, REST API & Database Schema",
    shortTitle: "Core Foundation",
    summary:
      "Laid the initial full-stack foundation for Kriri: React and Vite frontend shell, Node and Express API server, relational schema for core workspace entities, and application error boundaries.",
    sections: [
      {
        title: "Frontend Shell & Design Tokens",
        content:
          "Set up the React, Vite, and Tailwind CSS workspace with application layout navigation, client-side routing, base UI buttons and menus, and an ErrorBoundary wrapper.",
      },
      {
        title: "Express API & Relational Schema",
        content:
          "Initialized the Express backend, environment configuration, database connection layer, and core relational tables for users, workspaces, workspace_members, projects, milestones, tasks, and comments.",
      },
    ],
  },
];
