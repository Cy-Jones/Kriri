import { dark } from "@clerk/themes";
import { generateThemePalette } from "./themeEngine";

const PRESET_ACCENTS = {
  indigo: "#5e6ad2",
  blue: "#3b82f6",
  emerald: "#10b981",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  rose: "#f43f5e",
  zinc: "#71717a",
};

export function getActiveAccentHex() {
  if (typeof window === "undefined") return "#5e6ad2";
  const stored = localStorage.getItem("kriri-accent-color") || "indigo";
  if (stored.startsWith("#")) return stored;
  if (stored === "custom") {
    return localStorage.getItem("kriri-custom-accent-hex") || "#5e6ad2";
  }
  return PRESET_ACCENTS[stored] || "#5e6ad2";
}

/**
 * Generates dynamic Clerk appearance configuration synchronized with KRIRI's theme.
 * Seamlessly supports Default Light, Default Dark, and all Custom themes.
 */
export function getClerkAppearance({ theme, effectiveTheme, darkFlavor, lightFlavor, accentColor }) {
  const isCustom = theme === "custom";
  const customBg =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-custom-theme-bg") || "#191a22"
      : "#191a22";
  const customAccent =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-custom-theme-accent") || "#5e6ad2"
      : "#5e6ad2";
  const customContrast =
    typeof window !== "undefined"
      ? Number(localStorage.getItem("kriri-custom-theme-contrast") || "30")
      : 30;
  const sidebarEnabled =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-custom-sidebar-enabled") === "true"
      : false;
  const sidebarBg =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-custom-sidebar-bg") || "#121214"
      : "#121214";
  const sidebarAccent =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-custom-sidebar-accent") || customAccent
      : customAccent;
  const sidebarContrast =
    typeof window !== "undefined"
      ? Number(localStorage.getItem("kriri-custom-sidebar-contrast") || "30")
      : 30;

  const currentDarkFlavor =
    darkFlavor ||
    (typeof window !== "undefined" ? localStorage.getItem("kriri-dark-flavor") : null) ||
    "default";
  const currentLightFlavor =
    lightFlavor ||
    (typeof window !== "undefined" ? localStorage.getItem("kriri-light-flavor") : null) ||
    "shaded";

  const resolvedAccent = accentColor && accentColor.startsWith("#")
    ? accentColor
    : (PRESET_ACCENTS[accentColor] || getActiveAccentHex());

  const palette = generateThemePalette(
    isCustom
      ? {
          themeMode: "custom",
          bg: customBg,
          accent: customAccent,
          contrast: customContrast,
          sidebarEnabled,
          sidebarBg,
          sidebarAccent,
          sidebarContrast,
        }
      : {
          themeMode: effectiveTheme === "light" ? "light" : "dark",
          darkFlavor: currentDarkFlavor,
          lightFlavor: currentLightFlavor,
          accent: resolvedAccent,
        }
  );

  const { tokens, colorScheme } = palette;
  const isDark = colorScheme === "dark";

  const popoverBg = tokens["--popover"] || (isDark ? "#1e1f21" : "#ffffff");
  const popoverFg = tokens["--popover-foreground"] || (isDark ? "#f4f4f5" : "#09090b");
  const popoverMuted = tokens["--muted-foreground"] || (isDark ? "#8a8f98" : "#71717a");
  const popoverBorder = tokens["--border"] || (isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.08)");
  const popoverHover = tokens["--surface-hover"] || (isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)");
  const surfaceBg = tokens["--surface"] || (isDark ? "#131416" : "#ffffff");
  const primaryBg = resolvedAccent || tokens["--primary"] || tokens["--kriri-accent"] || "#5e6ad2";
  const primaryFg = tokens["--primary-foreground"] || "#ffffff";
  const sidebarFg = tokens["--sidebar-foreground"] || (isDark ? "#f4f4f5" : "#09090b");

  return {
    baseTheme: isDark ? dark : undefined,
    variables: {
      colorPrimary: primaryBg,
      colorBackground: popoverBg,
      colorInputBackground: tokens["--input"] || tokens["--surface-muted"] || (isDark ? "#1c1d21" : "#f4f4f5"),
      colorInputText: popoverFg,
      colorText: popoverFg,
      colorTextSecondary: popoverMuted,
      fontFamily: '"Plus Jakarta Sans", "Plus Jakarta Sans Variable", sans-serif',
      borderRadius: "1rem",
    },
    elements: {
      modalContent: {
        backgroundColor: popoverBg,
        color: popoverFg,
        borderRadius: "1.25rem",
        border: `1px solid ${popoverBorder}`,
        overflow: "hidden",
      },
      card: {
        backgroundColor: popoverBg,
        color: popoverFg,
        border: `1px solid ${popoverBorder}`,
        borderRadius: "1.25rem",
        overflow: "hidden",
        boxShadow: isDark
          ? "0 24px 60px -12px rgba(0, 0, 0, 0.7), 0 2px 4px -1px rgba(0, 0, 0, 0.4)"
          : "0 25px 50px -12px rgba(0, 0, 0, 0.18), 0 8px 10px -6px rgba(0, 0, 0, 0.04)",
      },
      organizationProfileRoot: {
        backgroundColor: "transparent",
        borderRadius: "1rem",
        overflow: "hidden",
      },
      createOrganizationRoot: {
        backgroundColor: popoverBg,
        borderRadius: "1.25rem",
        overflow: "hidden",
      },
      userProfileRoot: {
        backgroundColor: "transparent",
        borderRadius: "1rem",
        overflow: "hidden",
      },
      organizationSwitcherPopoverCard: {
        backgroundColor: popoverBg,
        color: popoverFg,
        border: `1px solid ${popoverBorder}`,
        borderRadius: "1rem",
        overflow: "hidden",
        boxShadow: isDark
          ? "0 20px 40px -8px rgba(0, 0, 0, 0.6)"
          : "0 16px 36px -4px rgba(0, 0, 0, 0.12), 0 4px 12px -2px rgba(0, 0, 0, 0.06)",
      },
      userButtonPopoverCard: {
        backgroundColor: popoverBg,
        color: popoverFg,
        border: `1px solid ${popoverBorder}`,
        borderRadius: "1rem",
        overflow: "hidden",
        boxShadow: isDark
          ? "0 20px 40px -8px rgba(0, 0, 0, 0.6)"
          : "0 16px 36px -4px rgba(0, 0, 0, 0.12), 0 4px 12px -2px rgba(0, 0, 0, 0.06)",
      },
      organizationPreviewMainIdentifier: {
        color: `${popoverFg} !important`,
        fontWeight: "500",
      },
      organizationPreviewSecondaryIdentifier: {
        color: `${popoverMuted} !important`,
      },
      userPreviewMainIdentifier: {
        color: `${popoverFg} !important`,
        fontWeight: "500",
      },
      userPreviewSecondaryIdentifier: {
        color: `${popoverMuted} !important`,
      },
      organizationSwitcherPopoverActions: {
        borderTop: `1px solid ${popoverBorder}`,
      },
      organizationSwitcherPopoverActionButton: {
        color: popoverFg,
        "&:hover": {
          backgroundColor: popoverHover,
        },
      },
      organizationSwitcherPopoverActionButtonText: {
        color: popoverFg,
      },
      organizationSwitcherPreviewButton: {
        color: popoverFg,
        "&:hover": {
          backgroundColor: popoverHover,
        },
      },
      organizationSwitcherPopoverFooter: {
        backgroundColor: tokens["--surface-muted"] || (isDark ? "rgba(255, 255, 255, 0.03)" : "#fafafa"),
        borderTop: `1px solid ${popoverBorder}`,
      },
      formButtonPrimary: {
        backgroundColor: `${primaryBg} !important`,
        color: `${primaryFg} !important`,
        "&:hover": {
          backgroundColor: `${primaryBg} !important`,
          opacity: "0.92",
        },
      },
      membersPageInviteButton: {
        backgroundColor: `${primaryBg} !important`,
        color: `${primaryFg} !important`,
        "&:hover": {
          backgroundColor: `${primaryBg} !important`,
          opacity: "0.92",
        },
      },
      profileSectionPrimaryButton: {
        "&[data-color='primary']": {
          color: `${primaryBg} !important`,
          backgroundColor: "transparent !important",
        },
      },
      profileSectionAction__profile: {
        color: `${primaryBg} !important`,
      },
      profileSectionAction: {
        color: `${primaryBg} !important`,
      },
      badge: {
        "&[data-color='primary']": {
          backgroundColor: `${primaryBg} !important`,
          color: "#ffffff !important",
        },
      },
      navbar: {
        backgroundColor: "transparent",
        borderRight: "none",
      },
      organizationSwitcherTrigger: {
        color: sidebarFg,
        "&:hover": {
          backgroundColor: "var(--sidebar-hover, rgba(255, 255, 255, 0.06))",
        },
      },
    },
  };
}

/**
 * Dedicated appearance for Clerk's pre-built SignIn and SignUp components.
 * Light mode matching Kriri's public pages: white card, dark text, coral primary.
 */
export function getAuthPageAppearance({ effectiveTheme = "light" } = {}) {
  const isDark = effectiveTheme === "dark";
  const bg = isDark ? "#151311" : "#ffffff";
  const fg = isDark ? "#FAF8F5" : "#12100E";
  const muted = isDark ? "#A8A097" : "#6C635B";
  const border = isDark ? "#2A2521" : "rgba(0, 0, 0, 0.09)";
  const inputBg = isDark ? "#1C1916" : "#ffffff";
  const hoverBg = isDark ? "#221E1B" : "#FAF7F3";
  const coralLink = isDark ? "#FF8A5C" : "#B8390B";

  return {
    baseTheme: isDark ? dark : undefined,
    variables: {
      colorPrimary: "#D4450E",
      colorBackground: bg,
      colorInputBackground: inputBg,
      colorInputText: fg,
      colorText: fg,
      colorTextSecondary: muted,
      colorTextOnPrimaryBackground: "#ffffff",
      fontFamily: '"Plus Jakarta Sans", "Plus Jakarta Sans Variable", -apple-system, BlinkMacSystemFont, sans-serif',
      borderRadius: "0.875rem",
    },
    elements: {
      rootBox: {
        width: "100%",
        maxWidth: "400px",
        margin: "0 auto",
        display: "flex",
        justifyContent: "center",
      },
      cardBox: {
        width: "100%",
        maxWidth: "100%",
        margin: "0 auto",
      },
      card: {
        backgroundColor: bg,
        color: fg,
        border: `1px solid ${border}`,
        borderRadius: "1.25rem",
        overflow: "hidden",
        boxShadow: isDark
          ? "0 25px 50px -12px rgba(0, 0, 0, 0.65)"
          : "0 25px 50px -12px rgba(18, 16, 14, 0.10), 0 8px 10px -6px rgba(18, 16, 14, 0.04)",
      },
      footer: {
        backgroundColor: bg,
      },
      logoBox: {
        display: "none",
      },
      formButtonPrimary: {
        backgroundColor: "#D4450E",
        backgroundImage: "none",
        color: "#ffffff",
        fontWeight: "600",
        borderRadius: "9999px",
        "&:hover": {
          backgroundColor: "#B8390B",
          backgroundImage: "none",
        },
      },
      socialButtonsBlockButton: {
        backgroundColor: inputBg,
        border: `1px solid ${border}`,
        borderRadius: "9999px",
        color: fg,
        "&:hover": {
          backgroundColor: hoverBg,
          borderColor: isDark ? "#3B342E" : "rgba(0, 0, 0, 0.2)",
        },
      },
      formField: {
        width: "100%",
        marginBottom: "0.75rem",
      },
      formFieldRow: {
        width: "100%",
      },
      formFieldLabel: {
        color: isDark ? "#CEC5BC" : "#3f3f46",
        fontSize: "0.8125rem",
        fontWeight: "500",
        marginBottom: "0.25rem",
      },
      formFieldInput: {
        backgroundColor: inputBg,
        border: `1px solid ${border}`,
        color: fg,
        borderRadius: "0.75rem",
        "&:focus": {
          borderColor: "#FF6B35",
        },
      },
      formFieldErrorText: {
        color: isDark ? "#FCA5A5" : "#B91C1C",
        fontSize: "0.8125rem",
        marginTop: "0.375rem",
      },
      formFieldWarningText: {
        color: "#fbbf24",
        fontSize: "0.8125rem",
        marginTop: "0.375rem",
      },
      alert: {
        backgroundColor: "rgba(239, 68, 68, 0.08)",
        border: "1px solid rgba(239, 68, 68, 0.25)",
        borderRadius: "0.75rem",
        color: isDark ? "#FCA5A5" : "#b91c1c",
        marginBottom: "1rem",
      },
      alertText: {
        color: isDark ? "#FCA5A5" : "#b91c1c",
        fontSize: "0.8125rem",
      },
      identityPreviewText: {
        color: fg,
      },
      identityPreviewEditButton: {
        color: muted,
        "&:hover": {
          color: fg,
        },
      },
      footerActionLink: {
        color: coralLink,
        fontWeight: "600",
        "&:hover": {
          textDecoration: "underline",
        },
      },
      headerTitle: {
        color: fg,
        fontFamily: '"Plus Jakarta Sans", sans-serif',
      },
      headerSubtitle: {
        color: muted,
      },
      dividerLine: {
        backgroundColor: border,
      },
      dividerText: {
        color: muted,
      },
    },
  };
}

/**
 * Dedicated appearance for Clerk's pre-built PricingTable component.
 * Ensures multi-column layout responsiveness and Kriri dark mode styling.
 */
export function getPricingTableAppearance() {
  return {
    baseTheme: dark,
    variables: {
      colorPrimary: "#ffffff",
      colorBackground: "#0d0e11",
      colorInputBackground: "#16171b",
      colorInputText: "#ffffff",
      colorText: "#ffffff",
      colorTextSecondary: "#a1a1aa",
      colorTextOnPrimaryBackground: "#000000",
      fontFamily:
        '"Plus Jakarta Sans", "Plus Jakarta Sans Variable", -apple-system, BlinkMacSystemFont, sans-serif',
      borderRadius: "0.875rem",
    },
    elements: {
      rootBox: {
        width: "100%",
        maxWidth: "1100px",
        margin: "0 auto",
      },
      pricingTableCard: {
        backgroundColor: "#0d0e11",
        borderColor: "rgba(255, 255, 255, 0.08)",
        borderRadius: "1.25rem",
      },
    },
  };
}
