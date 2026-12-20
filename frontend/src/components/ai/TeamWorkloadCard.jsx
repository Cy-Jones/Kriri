import { useState, useEffect, useMemo, useCallback } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import {
  RiArrowDownSLine,
  RiArrowRightUpLine,
  RiArrowUpSLine,
  RiRefreshLine,
} from "@remixicon/react";
import { api } from "../../lib/api";
import { getAvatarColor } from "../../lib/avatarUtils";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { cx } from "@/utils/cx";

const SLICE_COLORS = [
  "var(--color-rose-500)",
  "var(--color-blue-500)",
  "var(--color-emerald-500)",
  "var(--color-amber-500)",
  "var(--color-purple-500)",
  "var(--color-cyan-500)",
  "var(--color-orange-500)",
  "var(--color-indigo-500)",
];

const CAPACITY_META = [
  {
    key: "Overloaded",
    label: "Overloaded",
    chipColor: "rose",
    dotClass: "bg-rose-500",
    hint: "Consider reassigning tasks",
  },
  {
    key: "Optimal",
    label: "Optimal",
    chipColor: "lime",
    dotClass: "bg-emerald-500",
    hint: "Balanced active workload",
  },
  {
    key: "Underallocated",
    label: "Available",
    chipColor: "yellow",
    dotClass: "bg-amber-500",
    hint: "Has room for more work",
  },
];

export default function TeamWorkloadCard({
  workspaceMembers = [],
  onSelectMember,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hoveredUserId, setHoveredUserId] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        return localStorage.getItem("kriri:team_workload_collapsed") === "true";
      } catch {}
    }
    return false;
  });

  const fetchWorkload = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await api.get("/ai/workload");
      setData(res);
    } catch (err) {
      console.error("Failed to fetch team workload:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkload();
  }, [fetchWorkload]);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("kriri:team_workload_collapsed", String(next));
        } catch {}
      }
      return next;
    });
  };

  const memberLookup = useMemo(() => {
    const map = new Map();
    if (Array.isArray(workspaceMembers)) {
      workspaceMembers.forEach((m) => {
        if (m.id) map.set(String(m.id), m);
        if (m.email) map.set(m.email.toLowerCase(), m);
      });
    }
    return map;
  }, [workspaceMembers]);

  const members = useMemo(() => {
    const rawMembers = data?.members;
    if (!rawMembers) return [];
    return rawMembers.map((m, idx) => {
      const matched =
        memberLookup.get(String(m.userId)) ||
        (m.email ? memberLookup.get(m.email.toLowerCase()) : null);
      const active = Number(m.activeTasks) || 0;
      const overdue = Number(m.overdueTasks) || 0;
      const done = Number(m.completedTasks) || 0;

      return {
        userId: String(m.userId),
        name: m.name || matched?.name || "Member",
        email: m.email || matched?.email || "",
        avatarUrl: m.avatarUrl || matched?.avatar_url || matched?.avatarUrl || null,
        role: matched?.role || "Member",
        memberRecord: matched || null,
        active,
        overdue,
        done,
        capacityStatus: m.capacityStatus || "Optimal",
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
      };
    });
  }, [data, memberLookup]);

  const totalActive = useMemo(() => {
    if (data?.summary?.totalActiveTasks !== undefined) {
      return data.summary.totalActiveTasks;
    }
    return members.reduce((sum, m) => sum + m.active, 0);
  }, [data, members]);

  const donutSlices = useMemo(
    () => members.filter((m) => m.active > 0),
    [members],
  );

  const groupedByCapacity = useMemo(() => {
    const groups = { Overloaded: [], Optimal: [], Underallocated: [] };
    members.forEach((m) => {
      const bucket = groups[m.capacityStatus] ? m.capacityStatus : "Optimal";
      groups[bucket].push(m);
    });
    return groups;
  }, [members]);

  if (loading && !data) {
    return (
      <section className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
        <Skeleton className="h-[220px] w-full rounded-2lg" />
      </section>
    );
  }

  if (!data || members.length === 0) return null;

  const activeMember = hoveredUserId
    ? members.find((m) => m.userId === hoveredUserId) || null
    : null;
  const balanceIndex = data?.summary?.balanceIndex ?? 0;

  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
      {/* Unified Header */}
      <div className="flex items-start justify-between gap-3 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">
            Workload & capacity
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
              {activeMember ? activeMember.active : totalActive}
            </p>
            <Chip
              variant="bold"
              color={
                balanceIndex >= 70 ? "lime" : balanceIndex >= 40 ? "yellow" : "rose"
              }
            >
              {activeMember
                ? `${totalActive > 0 ? Math.round((activeMember.active / totalActive) * 100) : 0}% of load`
                : `${balanceIndex}% balanced`}
            </Chip>
          </div>
          <p className="text-caption-1-medium text-text-tertiary tabular-nums">
            {activeMember
              ? `${activeMember.name} · ${activeMember.overdue} overdue · ${activeMember.done} done`
              : `Active tasks across ${members.length} ${members.length === 1 ? "member" : "members"}`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="secondary"
            size="small"
            iconOnly
            leadingIcon={RiRefreshLine}
            disabled={refreshing}
            aria-label="Refresh workload analysis"
            onClick={() => fetchWorkload(true)}
            className={refreshing ? "[&_svg]:animate-spin" : undefined}
          />
          <Button
            variant="secondary"
            size="small"
            iconOnly
            leadingIcon={isCollapsed ? RiArrowDownSLine : RiArrowUpSLine}
            aria-label={isCollapsed ? "Expand workload section" : "Collapse workload section"}
            onClick={toggleCollapse}
          />
        </div>
      </div>

      {/* Unified Inner Tile: Donut + Capacity Buckets */}
      {!isCollapsed && (
        <div className="flex flex-col items-center gap-6 rounded-2lg bg-background-inner-default p-4 shadow-card lg:flex-row lg:items-stretch">
          {/* Left: Donut */}
          <div className="flex shrink-0 items-center justify-center">
            <div className="relative h-[196px] w-[196px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      donutSlices.length > 0
                        ? donutSlices
                        : [
                            {
                              userId: "empty",
                              name: "No active tasks",
                              active: 1,
                              color: "var(--color-chart-track)",
                            },
                          ]
                    }
                    dataKey="active"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="64%"
                    outerRadius="92%"
                    paddingAngle={donutSlices.length > 1 ? 2.5 : 0}
                    cornerRadius={5}
                    stroke="none"
                    isAnimationActive={false}
                    onMouseEnter={(_, idx) => {
                      const slice = donutSlices[idx];
                      if (slice) setHoveredUserId(slice.userId);
                    }}
                    onMouseLeave={() => setHoveredUserId(null)}
                    onClick={(_, idx) => {
                      const slice = donutSlices[idx];
                      if (slice?.memberRecord) onSelectMember?.(slice.memberRecord);
                    }}
                  >
                    {donutSlices.length > 0 ? (
                      donutSlices.map((slice) => (
                        <Cell
                          key={slice.userId}
                          fill={slice.color}
                          opacity={
                            !hoveredUserId || hoveredUserId === slice.userId ? 1 : 0.28
                          }
                          className="cursor-pointer outline-none transition-opacity duration-150"
                        />
                      ))
                    ) : (
                      <Cell fill="var(--color-chart-track)" />
                    )}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-title-1-medium text-text-primary tabular-nums">
                  {activeMember ? activeMember.active : totalActive}
                </span>
                <span className="max-w-[96px] truncate text-caption-1-medium text-text-tertiary">
                  {activeMember ? activeMember.name.split(" ")[0] : "Active tasks"}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Capacity Groups (hover syncs with donut slice!) */}
          <div className="flex w-full min-w-0 flex-1 flex-col justify-center divide-y divide-separator-border lg:border-l lg:border-separator-border lg:pl-6">
            {CAPACITY_META.map((bucket) => {
              const bucketMembers = groupedByCapacity[bucket.key] || [];
              return (
                <div
                  key={bucket.key}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span
                        className={cx("size-2 shrink-0 rounded-full", bucket.dotClass)}
                        aria-hidden
                      />
                      <span className="text-body-2-medium text-text-primary">
                        {bucket.label}
                      </span>
                      <span className="text-caption-1-medium text-text-tertiary">
                        {bucket.hint}
                      </span>
                    </span>
                    <Chip
                      variant="caption"
                      color={bucket.chipColor}
                      className="shrink-0 py-0.5 tabular-nums"
                    >
                      {bucketMembers.length}
                    </Chip>
                  </div>

                  {bucketMembers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {bucketMembers.map((m) => {
                        const share =
                          totalActive > 0
                            ? Math.round((m.active / totalActive) * 100)
                            : 0;
                        const isDimmed =
                          hoveredUserId !== null && hoveredUserId !== m.userId;

                        return (
                          <button
                            key={m.userId}
                            type="button"
                            onMouseEnter={() => setHoveredUserId(m.userId)}
                            onMouseLeave={() => setHoveredUserId(null)}
                            onClick={() =>
                              m.memberRecord && onSelectMember?.(m.memberRecord)
                            }
                            className={cx(
                              "group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-button-default bg-background-primary-default py-0.5 pr-2 pl-0.5 text-caption-1-medium text-text-primary transition-all duration-150 hover:bg-background-secondary-hover",
                              isDimmed && "opacity-45",
                            )}
                          >
                            {m.avatarUrl ? (
                              <img
                                src={m.avatarUrl}
                                alt={m.name}
                                className="size-5 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className={cx(
                                  "flex size-5 items-center justify-center rounded-full text-[9.5px] font-semibold text-white",
                                  getAvatarColor(m.name, m.email),
                                )}
                              >
                                {m.name.charAt(0).toUpperCase()}
                              </span>
                            )}
                            <span
                              className="size-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: m.color }}
                              aria-hidden
                            />
                            <span className="max-w-[112px] truncate">
                              {m.name.split(" ")[0]}
                            </span>
                            <span className="text-text-tertiary tabular-nums">
                              {m.active} · {share}%
                            </span>
                            <RiArrowRightUpLine className="size-3 text-foreground-icon-tertiary group-hover:text-foreground-icon-primary" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
