import { Rect } from "../../layout";
import { CollisionInput, CollisionPlan, Point } from "../types";

export function getRectCenter(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

export function isPointInsideRect(point: Point, rect: Rect): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function normalize(point: Point): Point {
  const length = Math.hypot(point.x, point.y);
  if (length === 0) {
    return { x: 1, y: 0 };
  }

  return { x: point.x / length, y: point.y / length };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function buildPathToPoint(points: Point[], segmentIndex: number, endPoint: Point): Point[] {
  return [...points.slice(0, segmentIndex + 1), endPoint];
}

export function getSegmentIntersection(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const denominator = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(denominator) < 0.0001) {
    return null;
  }

  const t = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / denominator;
  const u = ((a1.x - b1.x) * (a1.y - a2.y) - (a1.y - b1.y) * (a1.x - a2.x)) / denominator;
  if (t < 0 || t > 1 || u < 0 || u > 1) {
    return null;
  }

  return {
    x: a1.x + t * (a2.x - a1.x),
    y: a1.y + t * (a2.y - a1.y)
  };
}

function doesSegmentIntersectRect(start: Point, end: Point, rect: Rect): boolean {
  if (isPointInsideRect(start, rect) || isPointInsideRect(end, rect)) {
    return true;
  }

  const topLeft = { x: rect.x, y: rect.y };
  const topRight = { x: rect.x + rect.width, y: rect.y };
  const bottomLeft = { x: rect.x, y: rect.y + rect.height };
  const bottomRight = { x: rect.x + rect.width, y: rect.y + rect.height };

  return Boolean(
    getSegmentIntersection(start, end, topLeft, topRight) ||
      getSegmentIntersection(start, end, topRight, bottomRight) ||
      getSegmentIntersection(start, end, bottomRight, bottomLeft) ||
      getSegmentIntersection(start, end, bottomLeft, topLeft)
  );
}

export function doesPathIntersectAnyRect(points: Point[], rects: Rect[]): boolean {
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];

    for (const rect of rects) {
      if (doesSegmentIntersectRect(start, end, rect)) {
        return true;
      }
    }
  }

  return false;
}

export function getPathLength(points: Point[]): number {
  let length = 0;

  for (let index = 1; index < points.length; index += 1) {
    length += distance(points[index - 1], points[index]);
  }

  return length;
}

export function samplePointOnPath(points: Point[], progress: number): Point {
  if (points.length === 0) {
    return { x: 0, y: 0 };
  }

  if (points.length === 1) {
    return points[0];
  }

  const totalLength = getPathLength(points);
  const targetDistance = totalLength * progress;
  let accumulated = 0;

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = distance(start, end);

    if (accumulated + segmentLength >= targetDistance) {
      const segmentProgress = (targetDistance - accumulated) / segmentLength;
      return {
        x: start.x + (end.x - start.x) * segmentProgress,
        y: start.y + (end.y - start.y) * segmentProgress
      };
    }

    accumulated += segmentLength;
  }

  return points[points.length - 1];
}

export function buildCollisionPlan({
  redPath,
  yellowPath,
  redRect,
  yellowRect
}: CollisionInput): CollisionPlan | null {
  const redRadius = Math.max(redRect.width, redRect.height) * 0.5;
  const yellowRadius = Math.max(yellowRect.width, yellowRect.height) * 0.5;

  for (let redIndex = 0; redIndex < redPath.points.length - 1; redIndex += 1) {
    const redStart = redPath.points[redIndex];
    const redEnd = redPath.points[redIndex + 1];

    for (let yellowIndex = 0; yellowIndex < yellowPath.points.length - 1; yellowIndex += 1) {
      const yellowStart = yellowPath.points[yellowIndex];
      const yellowEnd = yellowPath.points[yellowIndex + 1];
      const collisionPoint = getSegmentIntersection(redStart, redEnd, yellowStart, yellowEnd);

      if (!collisionPoint) {
        continue;
      }

      const redDirection = normalize({ x: redEnd.x - redStart.x, y: redEnd.y - redStart.y });
      const yellowDirection = normalize({ x: yellowEnd.x - yellowStart.x, y: yellowEnd.y - yellowStart.y });

      const redCollisionCenter = {
        x: collisionPoint.x - redDirection.x * redRadius,
        y: collisionPoint.y - redDirection.y * redRadius
      };

      const yellowCollisionCenter = {
        x: collisionPoint.x - yellowDirection.x * yellowRadius,
        y: collisionPoint.y - yellowDirection.y * yellowRadius
      };

      const separationVector = normalize({
        x: redCollisionCenter.x - yellowCollisionCenter.x,
        y: redCollisionCenter.y - yellowCollisionCenter.y
      });

      return {
        redPath: buildPathToPoint(redPath.points, redIndex, redCollisionCenter),
        yellowPath: buildPathToPoint(yellowPath.points, yellowIndex, yellowCollisionCenter),
        separationVector:
          separationVector.x === 0 && separationVector.y === 0
            ? normalize({
              x: redDirection.y - yellowDirection.y,
              y: yellowDirection.x - redDirection.x
            })
            : separationVector
      };
    }
  }

  return null;
}
