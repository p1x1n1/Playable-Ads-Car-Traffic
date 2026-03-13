import { Group } from "@tweenjs/tween.js";
import { Application as PixiApplication } from "pixi.js";
import { COLORS, MainScene } from "./scenes/MainScene";

export class Game {
    public app: PixiApplication;
    public scene: MainScene;
    public tweenGroup = new Group();

    private mountNode: HTMLElement | null = null;
    private resizeObserver: ResizeObserver | null = null;

    constructor() {
        this.app = new PixiApplication({
            width: MainScene.WIDTH,
            height: MainScene.HEIGHT,
            backgroundColor: COLORS.bg,
            antialias: true,
            autoDensity: true,
            resolution: window.devicePixelRatio || 1
        });

        this.scene = new MainScene(this.tweenGroup);
        this.app.stage.addChild(this.scene);
        this.app.ticker.add(this.onTick);
    }

    public init(): void {
        this.mountNode = document.getElementById("app");
        if (!this.mountNode) {
            throw new Error("Element #app not found");
        }

        this.mountNode.replaceChildren(this.app.view);

        this.resizeObserver = new ResizeObserver(() => {
            this.syncViewportSize();
        });
        this.resizeObserver.observe(this.mountNode);

        window.addEventListener("resize", this.syncViewportSize);
        window.visualViewport?.addEventListener("resize", this.syncViewportSize);

        this.syncViewportSize();
    }

    private readonly onTick = (): void => {
        this.tweenGroup.update(performance.now());
    };

    private readonly syncViewportSize = (): void => {
        if (!this.mountNode) {
            return;
        }

        const width = this.mountNode.clientWidth || window.innerWidth;
        const height = this.mountNode.clientHeight || window.innerHeight;

        if (width === 0 || height === 0) {
            return;
        }

        this.app.renderer.resize(width, height);
        this.scene.resize(width, height);
    };

    public destroy(): void {
        this.app.ticker.remove(this.onTick);
        this.resizeObserver?.disconnect();
        window.removeEventListener("resize", this.syncViewportSize);
        window.visualViewport?.removeEventListener("resize", this.syncViewportSize);
        this.app.destroy(true, { children: true, texture: true, baseTexture: true });
    }
}

