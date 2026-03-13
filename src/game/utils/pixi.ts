import { Sprite } from "pixi.js";
import { Rect } from "../../layout";

export function fitSprite(sprite: Sprite, maxWidth: number, maxHeight: number): void {
  const textureWidth = sprite.texture.width || 1;
  const textureHeight = sprite.texture.height || 1;
  const scale = Math.min(maxWidth / textureWidth, maxHeight / textureHeight);

  sprite.scale.set(scale);
}

export function positionSpriteInRect(sprite: Sprite, rect: Rect, fill: number): void {
  fitSprite(sprite, rect.width * fill, rect.height * fill);
  sprite.position.set(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

export function positionSpriteNearBottomOfRect(
  sprite: Sprite,
  rect: Rect,
  widthFill: number,
  heightFill: number,
  bottomPaddingFactor: number
): void {
  fitSprite(sprite, rect.width * widthFill, rect.height * heightFill);
  sprite.position.set(
    rect.x + rect.width / 2,
    rect.y + rect.height - sprite.height / 2 - rect.height * bottomPaddingFactor
  );
}

export function fitSpriteByWidth(sprite: Sprite, width: number): void {
  const textureWidth = sprite.texture.width || 1;
  const scale = width / textureWidth;
  sprite.scale.set(scale);
}
