/** 3D studio document. Owned by the studio feature; stored per unit in the app store. */
import type { FinishPackId, FinishSlot, MaterialId } from "@/lib/scene/materials";

export type Vec3 = [number, number, number];

export interface SceneObject {
  id: string;
  /** key into the object library (lib/scene/library.ts) */
  kind: string;
  position: Vec3;
  rotationY: number;
  scale: number;
  color?: string;
  locked?: boolean;
}

export interface SceneDoc {
  /** key into templates (lib/scene/templates.ts) */
  template: string;
  /** legacy per-slot colours (still honoured as overrides when they differ from the template default) */
  materials: { wall: string; floor: string; roof: string; accent: string };
  /** finish pack (lib/scene/materials); missing in old docs = "contemporary" */
  finish?: FinishPackId;
  /** per-slot material overrides picked in the Materials panel */
  slots?: Partial<Record<FinishSlot, MaterialId>>;
  objects: SceneObject[];
  updatedAt: number;
}
