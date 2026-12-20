"use client";

import { useReducedMotion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useHoverCapable } from "@/lib/hooks/use-hover-capable";
import { buildDonut } from "./model";

const defaultFormat = (value) => value.toLocaleString("en-US");

export function useDonutModel({
  segments,
  thickness = 22,
  gap = 3,
  activeId,
  defaultActiveId = null,
  onActiveChange,
  onSelect,
  selectedId = null,
  formatValue = defaultFormat,
  label = "Donut chart",
}) {
  const reduce = useReducedMotion() ?? false;
  const canHover = useHoverCapable();
  const radius = 100 - thickness / 2 - 8;
  const { placed, total } = buildDonut(segments, { radius, thickness, gap });

  const [internal, setInternal] = useState(defaultActiveId);
  const raw = activeId === undefined ? internal : activeId;
  const active =
    raw !== null && placed.some((segment) => segment.id === raw) ? raw : null;

  const latest = useRef({ controlled: activeId !== undefined, onActiveChange });
  useLayoutEffect(() => {
    latest.current = { controlled: activeId !== undefined, onActiveChange };
  });

  const setActive = useCallback((id) => {
    if (!latest.current.controlled) setInternal(id);
    latest.current.onActiveChange?.(id);
  }, []);

  return {
    placed,
    total,
    radius,
    thickness,
    active,
    setActive,
    onSelect,
    selectedId,
    formatValue,
    label,
    reduce,
    canHover,
  };
}

export const DonutContext = createContext(null);

export function useDonutChart() {
  const model = useContext(DonutContext);
  if (!model) {
    throw new Error("Donut chart parts must be rendered inside DonutChart.");
  }
  return model;
}
