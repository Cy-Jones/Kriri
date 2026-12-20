import { useEffect, useState } from "react";
import { RiAddLine, RiCheckLine, RiCloseLine, RiSearchLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { cx } from "@/utils/cx";

const DEFAULT_CATEGORIES = [
  {
    name: "Product & Development",
    labels: [
      "Frontend",
      "Backend",
      "Database",
      "Mobile",
      "Web",
      "AI/ML",
      "Research",
      "Testing",
      "Bug",
      "Feature",
    ],
  },
  {
    name: "Design & Creative",
    labels: [
      "UI/UX",
      "Design",
      "Branding",
      "Content",
      "Copywriting",
      "Creative",
      "Media",
      "Video",
      "Photography",
    ],
  },
  {
    name: "Business & Operations",
    labels: [
      "Business",
      "Operations",
      "Finance",
      "Sales",
      "Marketing",
      "Strategy",
      "Planning",
      "Administration",
      "Legal",
      "HR",
    ],
  },
  {
    name: "Collaboration & Management",
    labels: [
      "Meeting",
      "Team",
      "Client",
      "Internal",
      "External",
      "Communication",
      "Review",
      "Approval",
      "Decision",
    ],
  },
  {
    name: "Project Lifecycle",
    labels: [
      "Planning",
      "Research",
      "Execution",
      "Launch",
      "Maintenance",
      "Documentation",
      "Reporting",
    ],
  },
];

export default function LabelPicker({
  selectedLabels = [],
  onChange,
  onClose,
  align = "left",
}) {
  const [search, setSearch] = useState("");

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const toggleLabel = (label) => {
    if (selectedLabels.includes(label)) {
      onChange(selectedLabels.filter((l) => l !== label));
    } else {
      onChange([...selectedLabels, label]);
    }
  };

  const cleanSearch = search.trim();
  const searchLower = cleanSearch.toLowerCase();

  const [customLabels, setCustomLabels] = useState(() => {
    try {
      const saved = localStorage.getItem("kriri_custom_labels");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!cleanSearch || cleanSearch.length > 30) return;

      const isExistingPredefined = DEFAULT_CATEGORIES.some((cat) =>
        cat.labels.some((l) => l.toLowerCase() === searchLower)
      );
      const isExistingCustom = customLabels.some((l) => l.toLowerCase() === searchLower);

      let labelToAdd = cleanSearch;
      if (isExistingPredefined) {
        labelToAdd =
          DEFAULT_CATEGORIES.flatMap((c) => c.labels).find(
            (l) => l.toLowerCase() === searchLower
          ) || labelToAdd;
      } else if (isExistingCustom) {
        labelToAdd =
          customLabels.find((l) => l.toLowerCase() === searchLower) || labelToAdd;
      } else {
        const newCustom = [...customLabels, labelToAdd];
        setCustomLabels(newCustom);
        localStorage.setItem("kriri_custom_labels", JSON.stringify(newCustom));
      }

      if (!selectedLabels.some((l) => l.toLowerCase() === searchLower)) {
        onChange([...selectedLabels, labelToAdd]);
      }
      setSearch("");
    }
  };

  const filteredCategories = DEFAULT_CATEGORIES.map((cat) => ({
    name: cat.name,
    labels: cat.labels.filter((label) => label.toLowerCase().includes(searchLower)),
  })).filter((cat) => cat.labels.length > 0);

  const filteredCustom = customLabels.filter((label) =>
    label.toLowerCase().includes(searchLower)
  );

  const exactMatchExists =
    DEFAULT_CATEGORIES.some((cat) =>
      cat.labels.some((l) => l.toLowerCase() === searchLower)
    ) || customLabels.some((l) => l.toLowerCase() === searchLower);

  const showCreateOption =
    cleanSearch.length > 0 && cleanSearch.length <= 30 && !exactMatchExists;

  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <PickerPortal onClose={onClose} align={align} isMobile={isMobile}>
      <div
        className={cx(
          "flex flex-col overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown",
          "animate-in fade-in-0 zoom-in-95 duration-150",
          isMobile ? "w-[320px] max-w-[calc(100vw-32px)] max-h-[75vh]" : "w-[308px] max-h-[360px]"
        )}
      >
        <div className="flex items-center gap-2 border-b border-separator-border px-3 py-2.5">
          <RiSearchLine className="size-4 shrink-0 text-foreground-icon-tertiary" />
          <input
            autoFocus
            placeholder="Search or add a label..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={30}
            className="w-full border-none bg-transparent text-body-2-regular text-text-primary outline-none placeholder:text-text-placeholder"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="flex size-5 shrink-0 items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
            >
              <RiCloseLine className="size-3.5" />
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
            >
              <RiCloseLine className="size-4" />
            </button>
          )}
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto p-2.5">
          {filteredCategories.map((cat) => (
            <div key={cat.name} className="mb-3.5 last:mb-0.5">
              <div className="mb-2 px-0.5 text-caption-1-medium text-text-tertiary">
                {cat.name}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cat.labels.map((label) => {
                  const isSelected = selectedLabels.includes(label);
                  return (
                    <button
                      type="button"
                      key={`${cat.name}-${label}`}
                      onClick={() => toggleLabel(label)}
                      className={cx(
                        "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors",
                        isSelected
                          ? "border-border-focus-ring bg-accent-500/12 text-text-primary"
                          : "border-border-button-default bg-background-secondary-default text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary"
                      )}
                    >
                      {isSelected && <RiCheckLine className="size-3 text-accent-500" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredCustom.length > 0 && (
            <div className="mb-3.5 last:mb-0.5">
              <div className="mb-2 px-0.5 text-caption-1-medium text-text-tertiary">
                Custom labels
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredCustom.map((label) => {
                  const isSelected = selectedLabels.includes(label);
                  return (
                    <button
                      type="button"
                      key={`custom-${label}`}
                      onClick={() => toggleLabel(label)}
                      className={cx(
                        "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors",
                        isSelected
                          ? "border-border-focus-ring bg-accent-500/12 text-text-primary"
                          : "border-border-button-default bg-background-secondary-default text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary"
                      )}
                    >
                      {isSelected && <RiCheckLine className="size-3 text-accent-500" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showCreateOption && (
            <button
              type="button"
              className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-2lg px-2.5 py-2 text-start text-body-2-regular text-text-secondary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
              onClick={() =>
                handleKeyDown({ key: "Enter", preventDefault: () => {} })
              }
            >
              <RiAddLine className="size-4 text-foreground-icon-tertiary" />
              <span>
                Create{" "}
                <span className="font-medium text-text-primary">"{cleanSearch}"</span>
              </span>
            </button>
          )}

          {filteredCategories.length === 0 &&
            filteredCustom.length === 0 &&
            !showCreateOption && (
              <div className="py-6 text-center text-caption-1-regular text-text-tertiary">
                No labels found
              </div>
            )}
        </div>
      </div>
    </PickerPortal>
  );
}
