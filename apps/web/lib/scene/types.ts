/** 3D studio document. Owned by the studio feature; stored per unit in the app store. */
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
  materials: { wall: string; floor: string; roof: string; accent: string };
  objects: SceneObject[];
  updatedAt: number;
}
