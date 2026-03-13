import { LayoutMetrics, Rect } from "../../layout";

export interface ParkingMetrics {
  slotGap: number;
  postWidth: number;
  lineTop: number;
  lineBottom: number;
  postXs: number[];
  footWidth: number;
  footHeight: number;
}

export interface LabelMetrics {
  x: number;
  y: number;
  fontSize: number;
}

export interface FinalOverlayMetrics {
  logoMaxWidth: number;
  logoMaxHeight: number;
  buttonMaxWidth: number;
  buttonMaxHeight: number;
  centerX: number;
  logoY: number;
  buttonCenterY: number;
}

export function getParkingMetrics(frame: Rect, slots: Rect[]): ParkingMetrics {
  const slotGap = slots[1].x - (slots[0].x + slots[0].width);
  const postWidth = Math.max(8, Math.round(slotGap * 0.16));
  const footWidth = Math.max(30, Math.round(postWidth * 3.3));
  const footHeight = Math.max(12, Math.round(postWidth * 1.15));
  const lineTop = frame.y;
  const lineBottom = frame.y + frame.height;
  const postXs = slots.map((slot) => slot.x - slotGap / 2);

  postXs.push(slots[slots.length - 1].x + slots[slots.length - 1].width + slotGap / 2);

  return {
    slotGap,
    postWidth,
    footWidth,
    footHeight,
    lineTop,
    lineBottom,
    postXs
  };
}

export function getParkingLabelMetrics(layout: LayoutMetrics, slotIndex: number): LabelMetrics {
  const slot = layout.slots[slotIndex];
  const labelYFactor = layout.orientation === "vertical" ? 0.72 : 0.68;
  const labelSizeFactor = layout.orientation === "vertical" ? 0.5 : 0.46;

  return {
    x: slot.x + slot.width / 2,
    y: slot.y + slot.height * labelYFactor,
    fontSize: Math.max(46, Math.round(slot.width * labelSizeFactor))
  };
}

export function getFailOverlayWidth(layout: LayoutMetrics): number {
  return layout.orientation === "vertical"
    ? Math.min(layout.screenWidth * 0.48, 280)
    : Math.min(layout.screenWidth * 0.28, 260);
}

export function getFinalOverlayMetrics(layout: LayoutMetrics): FinalOverlayMetrics {
  const isVertical = layout.orientation === "vertical";

  return {
    logoMaxWidth: isVertical ? layout.screenWidth * 0.5 : layout.screenWidth * 0.32,
    logoMaxHeight: isVertical ? layout.screenHeight * 0.18 : layout.screenHeight * 0.26,
    buttonMaxWidth: isVertical ? layout.screenWidth * 0.78 : layout.screenWidth * 0.56,
    buttonMaxHeight: isVertical ? layout.screenHeight * 0.21 : layout.screenHeight * 0.34,
    centerX: layout.screenWidth / 2,
    logoY: isVertical ? layout.screenHeight * 0.2 : layout.screenHeight * 0.28,
    buttonCenterY: isVertical ? layout.screenHeight * 0.54 : layout.screenHeight * 0.67
  };
}
