export const ctaCopy = {
  centered: {
    title: "Start building in minutes",
    description:
      "Set up a workspace, invite your team, and organize your first project.",
    primary: { label: "Get started", confirmedLabel: "Opened" },
    secondary: { label: "Contact us", confirmedLabel: "We'll email you" },
    note: "Free while in active development",
  },
  split: {
    title: "Your team, set up quickly",
    description:
      "Create your projects, bring everyone in, and keep work organized in one place.",
    primary: {
      label: "Create a workspace",
      confirmedLabel: "Workspace created",
    },
    secondary: { label: "Contact us", confirmedLabel: "We'll email you" },
    points: [
      "Shared projects, issues, and milestones",
      "Role-based workspace permissions",
      "Real-time updates across your team",
    ],
  },
  banner: {
    title: "Workflows are here",
    description: "Coordinate handoffs between teammates in one view.",
    primary: { label: "See how it works", confirmedLabel: "Opened" },
  },
};

/** Faces for the social proof line in the centered variant. */
export const ctaFaces = [];

/** Sample content for the split variant's setup card. */
export const ctaSetup = {
  workspace: "Northwind",
  steps: ["Create workspace", "Import 214 issues", "Invite 4 teammates"],
  faces: [],
};
