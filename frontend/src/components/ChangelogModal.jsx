import { useState, useMemo, useEffect, useRef } from "react";
import { Sparkles, CheckCircle2, Wrench } from "lucide-react";
import { Modal } from "@/components/base/modal/modal";
import { CloseButton } from "@/components/base/buttons/close-button";
import { releases } from "../data/changelogData";

export default function ChangelogModal({ isOpen, onOpenChange, initialRelease = null }) {
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const searchInputRef = useRef(null);

  // Set initial selected release if passed
  useEffect(() => {
    if (initialRelease) {
      const match = releases.find(
        (r) =>
          r.id === initialRelease ||
          r.title.toLowerCase().includes(initialRelease.toLowerCase()) ||
          r.shortTitle?.toLowerCase().includes(initialRelease.toLowerCase())
      );
      if (match) {
        setSelectedId(match.id);
      }
    } else if (releases.length > 0) {
      setSelectedId(releases[0].id);
    }
  }, [initialRelease, isOpen]);

  const filteredReleases = useMemo(() => {
    return releases.filter((release) => {
      // Tab matching
      let matchesTab = true;
      if (activeTab === "features") {
        matchesTab = Boolean(release.sections && release.sections.length > 0);
      } else if (activeTab === "polish") {
        matchesTab = Boolean(release.polish && release.polish.length > 0);
      } else if (activeTab === "fixes") {
        matchesTab = Boolean(release.fixes && release.fixes.length > 0);
      }

      // Search query matching
      let matchesSearch = true;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        matchesSearch =
          release.title.toLowerCase().includes(q) ||
          release.summary.toLowerCase().includes(q) ||
          release.date.toLowerCase().includes(q) ||
          release.sections?.some(
            (s) =>
              s.title.toLowerCase().includes(q) ||
              s.content.toLowerCase().includes(q)
          ) ||
          release.polish?.some((p) => p.toLowerCase().includes(q)) ||
          release.fixes?.some((f) => f.toLowerCase().includes(q));
      }

      return matchesTab && matchesSearch;
    });
  }, [activeTab, searchQuery]);

  const activeRelease = useMemo(() => {
    return (
      filteredReleases.find((r) => r.id === selectedId) ||
      filteredReleases[0] ||
      releases[0]
    );
  }, [filteredReleases, selectedId]);

  return (
    <Modal
      size="2xl"
      isOpen={Boolean(isOpen)}
      onOpenChange={onOpenChange}
      aria-label="Changelog and release notes"
      className="h-[78vh] max-h-[720px] py-0 gap-0 text-text-primary"
    >
      {/* Top Integrated Row */}
      <div className="flex items-center min-h-[54px] px-4 gap-3 border-b border-separator-border transition-colors flex-none">
        <div className="flex-none text-text-secondary">
          <Sparkles className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
        </div>
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search changelog and release notes..."
          className="min-w-0 flex-1 bg-transparent border-0 outline-none text-body-2-regular text-text-primary placeholder:text-text-placeholder"
        />

        <div className="flex items-center gap-1.5 flex-none pl-1">
          <span className="inline-flex items-center justify-center min-w-[28px] h-[22px] px-1.5 border border-separator-border rounded-md bg-kbd-subtle-background text-caption-2-regular font-mono text-kbd-foreground">
            Esc
          </span>
          <CloseButton
            size="sm"
            aria-label="Close"
            onClick={() => onOpenChange(false)}
          />
        </div>
      </div>

      {/* Subheader Filter Tabs */}
      <div className="border-b border-separator-border px-4 py-2 bg-background-secondary-default flex items-center justify-between gap-3 flex-none">
        <div className="flex items-center gap-1">
          {[
            { id: "all", label: "All Updates" },
            { id: "features", label: "Features" },
            { id: "polish", label: "Polish" },
            { id: "fixes", label: "Fixes" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1 rounded-md text-caption-1-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-background-primary-default text-text-primary shadow-card border border-separator-border"
                  : "text-text-secondary hover:text-text-primary hover:bg-background-primary-hover"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-caption-2-regular font-mono text-text-tertiary hidden sm:inline-block">
          {filteredReleases.length}{" "}
          {filteredReleases.length === 1 ? "release" : "releases"}
        </span>
      </div>

      {/* Body Split View */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Release List */}
        <div className="w-72 border-r border-separator-border bg-background-secondary-default/50 overflow-y-auto p-2 space-y-1 flex-none scrollbar-thin">
          {filteredReleases.length === 0 ? (
            <div className="p-4 text-center text-caption-1-regular text-text-tertiary">
              No releases match your search.
            </div>
          ) : (
            filteredReleases.map((rel) => {
              const isSelected = activeRelease?.id === rel.id;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => setSelectedId(rel.id)}
                  className={`w-full text-left p-3 rounded-xl transition-all border cursor-pointer ${
                    isSelected
                      ? "bg-background-primary-default border-separator-border shadow-card text-text-primary"
                      : "border-transparent hover:bg-background-primary-hover text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <div className="flex items-center justify-between text-caption-2-regular mb-1">
                    <span
                      className={`font-mono ${
                        isSelected ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-text-tertiary"
                      }`}
                    >
                      {rel.version}
                    </span>
                    <span className="text-text-tertiary">{rel.date}</span>
                  </div>
                  <div
                    className={`text-caption-1-medium leading-snug line-clamp-2 ${
                      isSelected ? "text-text-primary" : "text-text-secondary"
                    }`}
                  >
                    {rel.title}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Release Detail */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
          {activeRelease ? (
            <div className="max-w-2xl mx-auto space-y-6">
              {/* Release Header */}
              <div>
                <div className="flex items-center gap-2 text-caption-1-regular text-text-secondary font-mono mb-2">
                  <span className="px-1.5 py-0.5 rounded bg-background-secondary-default text-text-primary">
                    {activeRelease.version}
                  </span>
                  <span>•</span>
                  <span>{activeRelease.date}</span>
                </div>
                <h2 className="text-title-2-semibold text-text-primary tracking-tight leading-snug">
                  {activeRelease.title}
                </h2>
                <p className="mt-2.5 text-caption-1-regular text-text-secondary leading-relaxed">
                  {activeRelease.summary}
                </p>
              </div>

              {/* Key Features */}
              {activeRelease.sections && activeRelease.sections.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-caption-1-semibold uppercase tracking-wider text-text-secondary">
                    Key Features
                  </h3>
                  <div className="space-y-2.5">
                    {activeRelease.sections.map((section, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-separator-border bg-background-secondary-default/60"
                      >
                        <h4 className="text-caption-1-medium text-text-primary mb-1">
                          {section.title}
                        </h4>
                        <p className="text-caption-1-regular text-text-secondary leading-relaxed">
                          {section.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Polish */}
              {activeRelease.polish && activeRelease.polish.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-caption-1-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    Polish & Experience Improvements
                  </h3>
                  <ul className="space-y-2">
                    {activeRelease.polish.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-caption-1-regular text-text-secondary leading-relaxed"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500/80 dark:bg-amber-400/80 mt-1.5 flex-none" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Fixes */}
              {activeRelease.fixes && activeRelease.fixes.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-caption-1-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                    Bug Fixes & Hardening
                  </h3>
                  <ul className="space-y-2">
                    {activeRelease.fixes.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-caption-1-regular text-text-secondary leading-relaxed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-500/80 dark:text-blue-400/80 mt-0.5 flex-none" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-caption-1-regular text-text-tertiary">
              Select a release to view details
            </div>
          )}
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="border-t border-separator-border bg-background-secondary-default px-5 py-2.5 flex items-center justify-between text-caption-2-regular text-text-tertiary flex-none">
        <span>Press Esc to close</span>
        <span>Kriri Production Releases</span>
      </div>
    </Modal>
  );
}
