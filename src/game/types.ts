import { Rect } from "../layout";

export type CarId = "red" | "yellow";

export interface Point {
  x: number;
  y: number;
}

export interface CarConfig {
  id: CarId;
  color: number;
  targetSlotIndex: number;
}

export interface CarState {
  locked: boolean;
  moving: boolean;
}

export interface PathEntry {
  carId: CarId;
  color: number;
  targetSlotIndex: number;
  points: Point[];
}

export interface CollisionPlan {
  redPath: Point[];
  yellowPath: Point[];
  separationVector: Point;
}

export interface CollisionInput {
  redPath: PathEntry;
  yellowPath: PathEntry;
  redRect: Rect;
  yellowRect: Rect;
}
