import type { ReactNode } from "react";
import type { SheetState } from "@/components/plan/PlanSheet";
import type { Plan } from "@/components/plan/usePlan";

export type ViewProps = {
  plan: Plan;
  // The Life grid, already configured by LifePlan for this layout.
  grid: ReactNode;
  open: (s: SheetState) => void;
};
