export type Orientation = 'vertical' | 'horizontal';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface LayoutMetrics {
  screenWidth: number;
  screenHeight: number;
  orientation: Orientation;
  parkingArea: Rect;
  slots: Rect[];
  redCar: Rect;
  yellowCar: Rect;
  title: Point;
  titleFontSize: number;
  button: Rect;
}

export function getLayoutMetrics(screenWidth: number, screenHeight: number): LayoutMetrics {
  const orientation: Orientation = screenHeight >= screenWidth ? 'vertical' : 'horizontal';

  if (orientation === 'vertical') {
    const parkingWidth = screenWidth * 0.76;
    const parkingHeight = screenHeight * 0.34;
    const parkingX = (screenWidth - parkingWidth) / 2;
    const parkingY = 0;
    const slotGap = parkingWidth * 0.075;
    const slotWidth = (parkingWidth - slotGap * 5) / 4;
    const slotHeight = parkingHeight * 0.9;
    const slotY = parkingY + parkingHeight - slotHeight;
    const carSize = Math.min(screenWidth * 0.18, screenHeight * 0.11);

    return {
      screenWidth,
      screenHeight,
      orientation,
      parkingArea: {
        x: parkingX,
        y: parkingY,
        width: parkingWidth,
        height: parkingHeight
      },
      slots: Array.from({ length: 4 }, (_, index) => ({
        x: parkingX + slotGap + index * (slotWidth + slotGap),
        y: slotY,
        width: slotWidth,
        height: slotHeight
      })),
      redCar: {
        x: screenWidth * 0.27,
        y: screenHeight * 0.59,
        width: carSize,
        height: carSize * 1.18
      },
      yellowCar: {
        x: screenWidth * 0.61,
        y: screenHeight * 0.59,
        width: carSize,
        height: carSize * 1.18
      },
      title: {
        x: parkingX,
        y: screenHeight * 0.07
      },
      titleFontSize: Math.max(28, Math.round(screenWidth * 0.05)),
      button: {
        x: screenWidth * 0.14,
        y: screenHeight * 0.47,
        width: screenWidth * 0.72,
        height: Math.min(110, screenHeight * 0.1)
      }
    };
  }

  const parkingWidth = screenWidth * 0.72;
  const parkingHeight = screenHeight * 0.26;
  const parkingX = (screenWidth - parkingWidth) / 2;
  const parkingY = 0;
  const slotGap = parkingWidth * 0.07;
  const slotWidth = (parkingWidth - slotGap * 5) / 4;
  const slotHeight = parkingHeight * 0.9;
  const slotY = parkingY + parkingHeight - slotHeight;
  const carSize = Math.min(screenHeight * 0.19, screenWidth * 0.09);

  return {
    screenWidth,
    screenHeight,
    orientation,
    parkingArea: {
      x: parkingX,
      y: parkingY,
      width: parkingWidth,
      height: parkingHeight
    },
    slots: Array.from({ length: 4 }, (_, index) => ({
      x: parkingX + slotGap + index * (slotWidth + slotGap),
      y: slotY,
      width: slotWidth,
      height: slotHeight
    })),
    redCar: {
      x: screenWidth * 0.34,
      y: screenHeight * 0.62,
      width: carSize,
      height: carSize * 1.18
    },
    yellowCar: {
      x: screenWidth * 0.56,
      y: screenHeight * 0.62,
      width: carSize,
      height: carSize * 1.18
    },
    title: {
      x: parkingX,
      y: screenHeight * 0.08
    },
    titleFontSize: Math.max(24, Math.round(screenHeight * 0.065)),
    button: {
      x: screenWidth * 0.31,
      y: screenHeight * 0.5,
      width: Math.min(screenWidth * 0.38, 360),
      height: Math.min(108, screenHeight * 0.19)
    }
  };
}
