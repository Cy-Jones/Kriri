// Kriri Product Releases & Changelog
// Releases from v0.5.0 through v2.0.0 are aligned to GitHub commit dates in Cy-Jones/Kriri.
// Pre-v1.0 entries (v0.1.0–v0.4.0) document foundational work present in the initial push.

export const releases = [
  {
    id: "kriri-v2",
    date: "December 28, 2026",
    version: "v2.0.0",
    categories: ["features", "polish", "fixes"],
    title: "Kriri v2 Public Site, Storage Quotas & Bulk Triage",
    shortTitle: "Kriri v2 & Storage Quotas",
    summary:
      "Launched the redesigned Kriri v2 public site and transparent Pricing page, crisp SVG vector motion across Light and Dark modes, enforced 250 MB per-user storage quotas, bulk selection in Tasks and Projects, updated legal revision dates, and the full commit-aligned changelog.",
    sections: [
      {
        title: "Redesigned Public Site & Transparent Pricing",
        content:
          "Rebuilt Home, Features, Pricing, About, Changelog, Contact, Careers, Privacy, Terms, Login, Register, and 404 in Plus Jakarta Sans with BoardUI components, interactive hero tabs, and an honest $0 preview Pricing page grounded in published file limits.",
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
      "Updated the Privacy Policy and Terms of Service last-revised date to December 28, 2026 (v1.1) and added curved-corner brand logo assets to the README.",
    ],
    fixes: [
      "Locked public marketing CTA buttons to Warm Coral (#D4450E) so saved workspace accent preferences never bleed onto public pages.",
      "Fixed FAQ accordion question text inheriting coral tint on Pricing and locked hover/active states to primary foreground color.",
      "Centered SignIn and SignUp cards symmetrically across desktop, tablet, and mobile viewports.",
      "Hid the duplicate dark-mode logo box inside the auth card and hardened instant mobile header and status-bar color updates on theme toggles.",
    ],
  },
  {
    id: "prelaunch-compliance-audit",
    date: "December 26, 2026",
    version: "v1.8.0",
    categories: ["features", "polish", "fixes"],
    title: "Pre-Launch Compliance, Accessibility & Security Audit",
    shortTitle: "Compliance & Audit Fixes",
    summary:
      "Wired the live public contact form to email delivery, completed a pre-launch accessibility and compliance pass with third-party notices, cleaned up dead assets, and resolved 12 security and performance audit findings.",
    sections: [
      {
        title: "Live Contact Form & Compliance Pass",
        content:
          "Connected the public contact form directly to transactional email delivery alongside accessibility checks, legal compliance updates, and published MIT third-party notices.",
      },
      {
        title: "Security & Performance Audit Resolution",
        content:
          "Reviewed and resolved 12 targeted security and performance findings across backend controllers, route handling, and settings components.",
      },
    ],
    polish: [
      "Removed dead image assets and retired unused settings components across the frontend.",
    ],
    fixes: [
      "Hardened settings flows and addressed all 12 audit findings before public launch.",
    ],
  },
  {
    id: "transactional-emails-lockups",
    date: "December 23, 2026",
    version: "v1.7.0",
    categories: ["features", "polish", "fixes"],
    title: "Automated Workspace Emails & Dark Brand Lockups",
    shortTitle: "Emails & Dark Lockups",
    summary:
      "Added automated outbound emails for welcome onboarding, task assignments, @mentions, and account deletion confirmations, paired with matching monochrome and dark email brand lockups.",
    sections: [
      {
        title: "Automated Workspace Emails",
        content:
          "Sent clean branded email notifications for new account welcome messages, task assignments, @mentions, and account deletion confirmations.",
      },
      {
        title: "Email Brand Lockups",
        content:
          "Published matching monochrome and dark lockup PNG assets so outbound email headers and footers render sharply across mail clients.",
      },
    ],
    fixes: [
      "Hid the duplicate danger section label inside account settings.",
    ],
  },
  {
    id: "boardui-resources-brand",
    date: "December 21, 2026",
    version: "v1.6.0",
    categories: ["features", "polish", "fixes"],
    title: "BoardUI, Project Resources, Status Updates & Brand Refresh",
    shortTitle: "Resources & Brand Refresh",
    summary:
      "Adopted BoardUI across workspaces, project details, and task details; added attached project resources, status updates, inline milestones, and custom project icons and colors; upgraded authentication guards; and rolled out the final 20px Kriri ring lockup.",
    sections: [
      {
        title: "Project Resources & Status Updates",
        content:
          "Attach PDFs, Markdown specs, documents, spreadsheets, and images directly inside projects with server-side validation, and post structured status updates surfaced on a dedicated Latest Update card.",
      },
      {
        title: "Inline Milestones & Project Customization",
        content:
          "Edit project titles, summaries, and milestones inline, pick custom project icons and colors, and manage teams cleanly with updated permission utilities and BoardUI controls.",
      },
      {
        title: "Final Kriri Ring Lockup",
        content:
          "Rolled out the final 20px Kriri ring mark, full lockup, and updated favicons consistently across headers, footers, authentication screens, and email templates.",
      },
    ],
    polish: [
      "Upgraded the agent composer menus to ActionMenu and replaced missing setup text with a clear setup card.",
      "Improved mobile layouts across project and issue detail screens and added SPA fallback redirects for direct route loading.",
      "Removed duplicate brand wordmarks from headers and footers and removed the local Figma plugin from version control.",
    ],
    fixes: [
      "Aligned sign-up username validation to a 4-character minimum against the live API endpoint.",
      "Wrapped destructive organization deletion flows in fresh identity verification checks.",
    ],
  },
  {
    id: "navigation-speed-dependencies",
    date: "November 25, 2026",
    version: "v1.5.0",
    categories: ["features", "polish", "fixes"],
    title: "Navigation Speed, AI Assistant & Dependencies Overhaul",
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
      "Kept analytics telemetry dependencies current.",
    ],
    fixes: [
      "Resolved UI rendering bottlenecks on large task lists and board columns.",
      "Fixed touch interaction glitches on tooltips across tablet and mobile devices.",
    ],
  },
  {
    id: "mobile-overhaul-hardening",
    date: "October 27, 2026",
    version: "v1.4.0",
    categories: ["features", "polish", "fixes"],
    title: "Mobile Responsive Overhaul & Security Hardening",
    shortTitle: "Mobile & Hardening",
    summary:
      "Delivered a broad mobile responsiveness sweep across core workspace views alongside audit review fixes, real-time security improvements, and repository hygiene cleanup.",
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
      "Restructured production directories and removed internal planning docs from the remote repository.",
    ],
    fixes: [
      "Addressed security hardening findings across live updates and route handlers.",
    ],
  },
  {
    id: "project-identifiers-routing",
    date: "October 16, 2026",
    version: "v1.3.0",
    categories: ["features", "polish", "fixes"],
    title: "Standardized Project IDs, Public Pages & Faster Loading",
    shortTitle: "Project IDs & Speed",
    summary:
      "Introduced standardized KRI project identifiers, launched the initial public Features, Pricing, About, and Changelog pages, fixed personal workspace switching, removed artificial route delays, and expanded backend test coverage and bundle splitting.",
    sections: [
      {
        title: "Standardized Project Identifiers",
        content:
          "Projects now receive readable sequential identifiers formatted as KRI-INITIALS-N for quick reference in discussions, commits, and search.",
      },
      {
        title: "Public Marketing Pages",
        content:
          "Added dedicated initial Features, Pricing, About, and Changelog pages alongside the public landing site.",
      },
      {
        title: "Faster Startup & Bundle Splitting",
        content:
          "Eliminated artificial loading delays, accelerated OAuth sign-in startup, and split vendor chunks for noticeably faster initial loads.",
      },
    ],
    polish: [
      "Expanded automated backend test coverage and local analytics seed datasets.",
      "Switched route loading screens to a seamless dark presentation.",
    ],
    fixes: [
      "Fixed personal workspace switching bouncing users back to the previous organization.",
      "Replaced a lingering navigation label reference in the layout shell with the active route title.",
    ],
  },
  {
    id: "analytics-inbox-hairline",
    date: "October 9, 2026",
    version: "v1.2.0",
    categories: ["features", "polish", "fixes"],
    title: "Analytics, Notifications Inbox & Hairline Empty States",
    shortTitle: "Analytics & Inbox UI",
    summary:
      "Launched the Analytics workspace view and refreshed notifications inbox UI, added custom hairline empty-state figures, refactored the Projects page into modular components, and fixed a project creation crash.",
    sections: [
      {
        title: "Analytics & Notifications Inbox UI",
        content:
          "Shipped the initial Analytics workspace view alongside updated notifications and inbox controls for reviewing task activity and workspace updates in one place.",
      },
      {
        title: "Custom Hairline Empty-State Figures",
        content:
          "Introduced subtle isometric hairline artwork across empty states so blank lists and views stay calm and intentional.",
      },
    ],
    polish: [
      "Split the Projects page into cleaner, easier-to-maintain modules and applied formatting fixes.",
      "Cleaned up temporary root artifacts, test previews, and ignore rules across the repository.",
    ],
    fixes: [
      "Fixed a crash triggered during project creation.",
    ],
  },
  {
    id: "initial-fullstack-release",
    date: "October 6, 2026",
    version: "v1.0.0",
    categories: ["features", "polish", "fixes"],
    title: "Initial Full-Stack Release on GitHub",
    shortTitle: "Initial Full-Stack Release",
    summary:
      "Published the complete Kriri full-stack workspace to GitHub with multi-tenant workspaces, dual Kanban and List task views, Timeline rendering, keyboard navigation, comprehensive documentation, and full JavaScript standardization.",
    sections: [
      {
        title: "Multi-View Task & Project Workspace",
        content:
          "Included Kanban boards, tabular List views, horizontal Timeline rendering, Dashboard overview, Projects, Tasks, Milestones, Comments, Team directory, Settings, and a global command palette.",
      },
      {
        title: "Multi-Tenant Workspaces & Authentication",
        content:
          "Shipped organization workspaces with role-based access, sign-in/sign-up/onboarding flows, webhook-driven provisioning, and relational data modeling across users, workspaces, projects, milestones, tasks, and comments.",
      },
      {
        title: "JavaScript Standardization & README",
        content:
          "Standardized the codebase strictly from TypeScript to JavaScript to match the project stack requirements and published a complete architecture README.",
      },
    ],
    polish: [
      "Untracked internal agent skills and blueprint docs from version control for a cleaner public repository.",
      "Established dark-mode-first hairline styling across core workspace screens.",
    ],
  },
  {
    id: "repo-initialized",
    date: "September 29, 2026",
    version: "v0.5.0",
    categories: ["features"],
    title: "Repository Initialized",
    shortTitle: "Repository Created",
    summary:
      "Created the Cy-Jones/Kriri GitHub repository and published the initial README scaffold ahead of the full codebase push.",
    sections: [
      {
        title: "GitHub Repository Setup",
        content:
          "Initialized the remote repository with the first README commits to track all subsequent Kriri development.",
      },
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
