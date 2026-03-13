import { Easing, Group, Tween } from "@tweenjs/tween.js";
import {
    Container,
    Graphics,
    IDestroyOptions,
    InteractionEvent,
    Rectangle,
    Sprite,
    Text,
    TextStyle
} from "pixi.js";
import buttonImage from "../../../assets/Button.png";
import failImage from "../../../assets/fail3.png";
import gameLogoImage from "../../../assets/gamelogo.png";
import greenCarImage from "../../../assets/green_car.png";
import handImage from "../../../assets/hand.png";
import redCarImage from "../../../assets/red_car.png";
import yellowCarImage from "../../../assets/yellow_car.png";
import blueCarImage from "../../../assets/blue_car.png";
import { getLayoutMetrics, LayoutMetrics, Rect } from "../../layout";
import {
    buildCollisionPlan,
    distance,
    doesPathIntersectAnyRect,
    getPathLength,
    getRectCenter,
    isPointInsideRect,
    samplePointOnPath
} from "../utils/geometry";
import { fitSprite, fitSpriteByWidth, positionSpriteNearBottomOfRect } from "../utils/pixi";
import {
    getFailOverlayWidth,
    getFinalOverlayMetrics,
    getParkingLabelMetrics,
    getParkingMetrics
} from "../utils/sceneMetrics";
import { CarConfig, CarId, CarState, PathEntry, Point } from "../types";

export const COLORS = {
    bg: 0x545454,
    yellow: 0xffc841,
    red: 0xd1191f,
    white: 0xffffff,
    postShadow: 0xd9d9d9,
    dim: 0x111111,
    border: 0xffbf2d
};

const RED_CAR_CONFIG: CarConfig = { id: "red", color: COLORS.red, targetSlotIndex: 2 };
const YELLOW_CAR_CONFIG: CarConfig = { id: "yellow", color: COLORS.yellow, targetSlotIndex: 1 };
const CAR_CONFIGS: CarConfig[] = [RED_CAR_CONFIG, YELLOW_CAR_CONFIG];

export class MainScene extends Container {
    public static readonly WIDTH = 720;
    public static readonly HEIGHT = 1280;

    private static readonly MIN_POINT_DISTANCE = 8;
    private static readonly PATH_WIDTH = 10;
    private static readonly HINT_MOVE_DURATION = 1200;
    private static readonly HINT_START_DELAY = 250;
    private static readonly HINT_REPEAT_DELAY = 400;
    private static readonly HINT_FADE_DURATION = 350;
    private static readonly CAR_MOVE_SPEED = 0.45;
    private static readonly CRASH_PUSH_DISTANCE = 24;
    private static readonly CRASH_ROTATION = Math.PI / 2;
    private static readonly CRASH_ANIMATION_DURATION = 260;
    private static readonly FAIL_ANIMATION_DURATION = 420;
    private static readonly FAIL_HOLD_DURATION = 700;
    private static readonly FAIL_OUT_DURATION = 260;
    private static readonly DIM_ANIMATION_DURATION = 320;
    private static readonly LOGO_ENTER_DURATION = 540;
    private static readonly LOGO_SETTLE_DURATION = 140;
    private static readonly LOGO_ENTER_OFFSET_X = 220;
    private static readonly LOGO_START_SCALE = 0.25;
    private static readonly LOGO_OVERSHOOT_SCALE = 1.08;
    private static readonly LOGO_START_OFFSET_Y = 24;
    private static readonly LOGO_SHAKE_DURATION = 90;
    private static readonly LOGO_SHAKE_ROTATION = 0.08;
    private static readonly BUTTON_ENTER_DURATION = 420;
    private static readonly BUTTON_START_SCALE = 0.8;
    private static readonly BUTTON_END_SCALE = 1.14;
    private static readonly FINAL_DIM_ALPHA = 0.72;
    private static readonly IDLE_TIMEOUT = 20000;

    private readonly background = new Graphics();
    private readonly parking = new Graphics();
    private readonly border = new Graphics();
    private readonly paths = new Graphics();
    private readonly parkedCars = new Container();
    private readonly hint = Sprite.from(handImage);
    private readonly ui = new Container();
    private readonly failOverlay = new Container();
    private readonly failSprite = Sprite.from(failImage);
    private readonly finalOverlay = new Container();
    private readonly finalDim = new Graphics();
    private readonly finalLogo = Sprite.from(gameLogoImage);
    private readonly finalButton = Sprite.from(buttonImage);

    private readonly cars: Record<CarId, Container> = {
        red: new Container(),
        yellow: new Container()
    };

    private readonly carSprites: Record<CarId, Sprite> = {
        red: Sprite.from(redCarImage),
        yellow: Sprite.from(yellowCarImage)
    };

    private readonly parkedCarSprites = {
        green: Sprite.from(greenCarImage),
        blue: Sprite.from(blueCarImage)
    };

    private readonly carState: Record<CarId, CarState> = {
        red: { locked: false, moving: false },
        yellow: { locked: false, moving: false }
    };

    private readonly parkingLabels: Record<CarId, Text> = {
        yellow: new Text("P", new TextStyle({ fill: COLORS.yellow, fontWeight: "bold", fontFamily: "Arial" })),
        red: new Text("P", new TextStyle({ fill: COLORS.red, fontWeight: "bold", fontFamily: "Arial" }))
    };

    private layout: LayoutMetrics | null = null;
    private hintDismissed = false;
    private finalSceneVisible = false;

    private hintMoveTween: Tween<Point> | null = null;
    private hintFadeTween: Tween<object> | null = null;
    private movementTweens: Tween<{ progress: number }>[] = [];
    private crashTweens: Tween<object>[] = [];
    private overlayTweens: Tween<object>[] = [];

    private drawnPaths: PathEntry[] = [];
    private activePath: PathEntry | null = null;
    private collisionStarted = false;
    private failTimer: ReturnType<typeof setTimeout> | null = null;
    private idleTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(private readonly tweenGroup: Group) {
        super();

        this.addChild(this.background, this.border, this.parking, this.paths, this.parkedCars);
        this.addChild(this.cars.red, this.cars.yellow, this.ui, this.hint, this.failOverlay, this.finalOverlay);

        this.cars.red.addChild(this.carSprites.red);
        this.cars.yellow.addChild(this.carSprites.yellow);
        this.parkedCars.addChild(this.parkedCarSprites.green, this.parkedCarSprites.blue);

        this.ui.addChild(this.parkingLabels.yellow, this.parkingLabels.red);
        this.failOverlay.addChild(this.failSprite);
        this.finalOverlay.addChild(this.finalDim, this.finalLogo, this.finalButton);

        this.parkingLabels.yellow.anchor.set(0.5);
        this.parkingLabels.red.anchor.set(0.5);
        this.hint.anchor.set(0.5);
        this.failSprite.anchor.set(0.5);
        this.finalLogo.anchor.set(0.5);
        this.finalButton.anchor.set(0.5);
        this.carSprites.red.anchor.set(0.5);
        this.carSprites.yellow.anchor.set(0.5);
        this.parkedCarSprites.green.anchor.set(0.5);
        this.parkedCarSprites.blue.anchor.set(0.5);

        this.hint.visible = false;
        this.failOverlay.visible = false;
        this.finalOverlay.visible = false;

        this.finalButton.interactive = true;
        this.finalButton.buttonMode = true;
        this.finalButton.on("pointertap", this.handlePlayNow);

        this.setupAssetRefreshes();
        this.setupSceneInteractions();
        this.setupCarInteractions();
    }

    public resize(screenWidth: number, screenHeight: number): void {
        this.layout = getLayoutMetrics(screenWidth, screenHeight);
        this.hitArea = new Rectangle(0, 0, screenWidth, screenHeight);
        this.reset();
    }

    public override destroy(options?: IDestroyOptions | boolean): void {
        this.stopAllAnimations();

        this.off("pointerdown", this.handleSceneInteraction);
        this.off("pointermove", this.handlePointerMove);
        this.off("pointerup", this.finishDrawing);
        this.off("pointerupoutside", this.finishDrawing);

        this.cars.red.removeAllListeners();
        this.cars.yellow.removeAllListeners();
        this.finalButton.removeAllListeners();

        super.destroy(options);
    }

    private setupAssetRefreshes(): void {
        const sprites = [
            this.hint,
            this.failSprite,
            this.finalLogo,
            this.finalButton,
            this.carSprites.red,
            this.carSprites.yellow,
            this.parkedCarSprites.green,
            this.parkedCarSprites.blue
        ];

        for (const sprite of sprites) {
            if (!sprite.texture.baseTexture.valid) {
                sprite.texture.baseTexture.once("loaded", () => {
                    if (this.layout) {
                        this.renderScene();
                    }
                });
            }
        }
    }

    private setupSceneInteractions(): void {
        this.interactive = true;
        this.on("pointerdown", this.handleSceneInteraction);
        this.on("pointermove", this.handlePointerMove);
        this.on("pointerup", this.finishDrawing);
        this.on("pointerupoutside", this.finishDrawing);
    }

    private setupCarInteractions(): void {
        for (const config of CAR_CONFIGS) {
            const car = this.cars[config.id];
            car.interactive = true;
            car.buttonMode = true;

            car.on("pointerdown", (event: InteractionEvent) => {
                this.dismissHint();
                this.beginDrawing(config, event);
            });
        }
    }

    private reset(): void {
        this.drawnPaths = [];
        this.activePath = null;
        this.hintDismissed = false;
        this.collisionStarted = false;
        this.finalSceneVisible = false;

        for (const config of CAR_CONFIGS) {
            this.carState[config.id].locked = false;
            this.carState[config.id].moving = false;
        }

        this.stopAllAnimations();
        this.renderScene();
        this.restartIdleTimer();
    }

    private renderScene(): void {
        if (!this.layout) {
            return;
        }

        this.drawBackground(this.layout.screenWidth, this.layout.screenHeight);
        this.drawPlayfieldBorder();
        this.drawParking(this.layout.parkingArea, this.layout.slots);
        this.drawPaths();
        this.drawParkedCars();
        this.drawCars();
        this.drawHint();
        this.drawUi();
        this.drawFailOverlay();
        this.drawFinalOverlay();
    }

    private beginDrawing(config: CarConfig, event: InteractionEvent): void {
        if (!this.layout || this.carState[config.id].locked || this.collisionStarted) {
            return;
        }

        const carRect = this.getCarRect(config.id);
        const start = getRectCenter(carRect);
        const pointer = event.data.getLocalPosition(this);

        this.activePath = {
            carId: config.id,
            color: config.color,
            targetSlotIndex: config.targetSlotIndex,
            points: [start, { x: pointer.x, y: pointer.y }]
        };

        this.drawPaths();
    }

    private readonly handlePointerMove = (event: InteractionEvent): void => {
        this.registerInteraction();

        if (!this.activePath) {
            return;
        }

        const pointer = event.data.getLocalPosition(this);
        const lastPoint = this.activePath.points[this.activePath.points.length - 1];

        if (distance(pointer, lastPoint) < MainScene.MIN_POINT_DISTANCE) {
            return;
        }

        this.activePath.points.push({ x: pointer.x, y: pointer.y });
        this.drawPaths();
    };

    private readonly finishDrawing = (): void => {
        this.registerInteraction();

        if (!this.activePath || !this.layout) {
            return;
        }

        const path = this.activePath;
        const endPoint = path.points[path.points.length - 1];
        const targetSlot = this.layout.slots[path.targetSlotIndex];
        const isSuccessful = path.points.length > 1 && isPointInsideRect(endPoint, targetSlot);

        if (isSuccessful) {
            this.carState[path.carId].locked = true;
            this.drawnPaths.push(path);
            this.updateCarInteractivity();

            if (this.drawnPaths.length === CAR_CONFIGS.length) {
                this.playCollisionSequence();
            }
        }

        this.activePath = null;
        this.drawPaths();
    };

    private playCollisionSequence(): void {
        if (!this.layout || this.collisionStarted) {
            return;
        }

        const redPath = this.getDrawnPath("red");
        const yellowPath = this.getDrawnPath("yellow");

        if (!redPath || !yellowPath) {
            return;
        }

        const collisionPlan = buildCollisionPlan({
            redPath,
            yellowPath,
            redRect: this.getCarRect("red"),
            yellowRect: this.getCarRect("yellow")
        });
        if (!collisionPlan) {
            this.resetNonIntersectingPaths();
            return;
        }

        const occupiedSlots = [this.layout.slots[0], this.layout.slots[3]];
        if (
            doesPathIntersectAnyRect(collisionPlan.redPath, occupiedSlots) ||
            doesPathIntersectAnyRect(collisionPlan.yellowPath, occupiedSlots)
        ) {
            this.resetNonIntersectingPaths();
            return;
        }

        this.collisionStarted = true;
        this.updateCarInteractivity();
        this.stopHintTweens();
        this.hint.visible = false;

        let completedMoves = 0;
        const onMoveComplete = (): void => {
            completedMoves += 1;
            if (completedMoves === CAR_CONFIGS.length) {
                this.playCrashAnimation(collisionPlan.separationVector);
            }
        };

        const redDuration = this.getMoveDuration(collisionPlan.redPath);
        const yellowDuration = this.getMoveDuration(collisionPlan.yellowPath);
        const syncedDuration = Math.min(redDuration, yellowDuration);

        this.carState.red.moving = true;
        this.carState.yellow.moving = true;

        this.animateCarAlongPath("red", collisionPlan.redPath, syncedDuration, onMoveComplete);
        this.animateCarAlongPath("yellow", collisionPlan.yellowPath, syncedDuration, onMoveComplete);
    }

    private resetNonIntersectingPaths(): void {
        this.drawnPaths = [];
        this.activePath = null;

        for (const config of CAR_CONFIGS) {
            this.carState[config.id].locked = false;
            this.carState[config.id].moving = false;
        }

        this.drawPaths();
        this.drawCars();
    }

    private animateCarAlongPath(
        carId: CarId,
        path: Point[],
        duration: number,
        onComplete: () => void
    ): void {
        const car = this.cars[carId];
        const state = { progress: 0 };

        const tween = new Tween(state, this.tweenGroup)
            .to({ progress: 1 }, duration)
            .easing(Easing.Linear.None)
            .onUpdate(() => {
                const point = samplePointOnPath(path, state.progress);
                car.position.set(point.x, point.y);
            })
            .onComplete(() => {
                this.carState[carId].moving = false;
                onComplete();
            })
            .start();

        this.movementTweens.push(tween);
    }

    private getMoveDuration(path: Point[]): number {
        const pathLength = getPathLength(path);
        return Math.max(600, Math.round(pathLength / MainScene.CAR_MOVE_SPEED));
    }

    private playCrashAnimation(separationVector: Point): void {
        const redCar = this.cars.red;
        const yellowCar = this.cars.yellow;

        const push = {
            x: separationVector.x * MainScene.CRASH_PUSH_DISTANCE,
            y: separationVector.y * MainScene.CRASH_PUSH_DISTANCE
        };

        const redTarget = { x: redCar.x + push.x, y: redCar.y + push.y };
        const yellowTarget = { x: yellowCar.x - push.x, y: yellowCar.y - push.y };

        let completed = 0;
        const onCrashComplete = (): void => {
            completed += 1;
            if (completed === CAR_CONFIGS.length) {
                this.showFailThenFinal();
            }
        };

        this.crashTweens.push(
            new Tween(redCar, this.tweenGroup)
                .to(
                    { x: redTarget.x, y: redTarget.y, rotation: -MainScene.CRASH_ROTATION },
                    MainScene.CRASH_ANIMATION_DURATION
                )
                .easing(Easing.Back.Out)
                .onComplete(onCrashComplete)
                .start()
        );

        this.crashTweens.push(
            new Tween(yellowCar, this.tweenGroup)
                .to(
                    { x: yellowTarget.x, y: yellowTarget.y, rotation: MainScene.CRASH_ROTATION },
                    MainScene.CRASH_ANIMATION_DURATION
                )
                .easing(Easing.Back.Out)
                .onComplete(onCrashComplete)
                .start()
        );
    }

    private showFailThenFinal(): void {
        this.showFailOverlay();

        this.failTimer = setTimeout(() => {
            this.hideFailOverlay();
            this.failTimer = setTimeout(() => {
                this.showFinalScene();
            }, MainScene.FAIL_OUT_DURATION);
        }, MainScene.FAIL_HOLD_DURATION);
    }


    private drawBackground(screenWidth: number, screenHeight: number): void {
        this.background.clear();
        this.background.beginFill(COLORS.bg);
        this.background.drawRect(0, 0, screenWidth, screenHeight);
        this.background.endFill();
    }

    private drawPlayfieldBorder(): void {
        this.border.clear();
    }

    private drawParking(frame: Rect, slots: Rect[]): void {
        this.parking.clear();
        const { postWidth, footWidth, footHeight, lineTop, lineBottom, postXs } =
            getParkingMetrics(frame, slots);

        this.parking.beginFill(COLORS.bg);
        this.parking.drawRect(frame.x, frame.y, frame.width, frame.height);
        this.parking.endFill();

        this.parking.lineStyle(postWidth, COLORS.white, 1);
        for (const x of postXs) {
            this.parking.moveTo(x, lineTop);
            this.parking.lineTo(x, lineBottom - footHeight * 0.7);
        }

        for (const x of postXs) {
            const shadowOffset = footHeight * 0.08;

            this.parking.beginFill(COLORS.postShadow);
            const capWidth = footWidth * 0.5;
            const capHeight = footHeight * 0.5;
            const capRadius = capHeight / 2;
            const centerX = x + shadowOffset;
            const centerY = lineBottom - capHeight / 2 + shadowOffset;
            this.parking.drawRoundedRect(
                centerX - capWidth / 2,
                centerY - capHeight / 2,
                capWidth,
                capHeight,
                capRadius
            );

            this.parking.endFill();

            this.parking.beginFill(COLORS.white);
            this.parking.drawRoundedRect(
                x - capWidth / 2,
                lineBottom - capHeight,
                capWidth,
                capHeight,
                capRadius
            );
            this.parking.endFill();
        }
    }

    private drawPaths(): void {
        this.paths.clear();

        for (const path of this.drawnPaths) {
            this.drawPath(path);
        }

        if (this.activePath) {
            this.drawPath(this.activePath);
        }
    }

    private drawPath(path: PathEntry): void {
        const [start, ...rest] = path.points;
        if (!start || rest.length === 0) {
            return;
        }

        this.paths.lineStyle(MainScene.PATH_WIDTH, path.color, 1);
        this.paths.moveTo(start.x, start.y);

        for (const point of rest) {
            this.paths.lineTo(point.x, point.y);
        }
    }

    private drawParkedCars(): void {
        if (!this.layout) {
            return;
        }

        fitSpriteByWidth(this.parkedCarSprites.green, this.layout.slots[0].width * 0.78);
        this.parkedCarSprites.green.rotation = Math.PI;
        this.parkedCarSprites.green.position.set(
            this.layout.slots[0].x + this.layout.slots[0].width / 2,
            this.layout.slots[0].y + this.layout.slots[0].height - this.parkedCarSprites.green.height / 2 - this.layout.slots[0].height * 0.03
        );

        fitSpriteByWidth(this.parkedCarSprites.blue, this.layout.slots[3].width * 0.82);
        this.parkedCarSprites.blue.rotation = Math.PI;
        this.parkedCarSprites.blue.position.set(
            this.layout.slots[3].x + this.layout.slots[3].width / 2,
            this.layout.slots[3].y + this.layout.slots[3].height - this.parkedCarSprites.blue.height / 2 - this.layout.slots[3].height * 0.03
        );
    }

    private drawCars(): void {
        if (!this.layout) {
            return;
        }

        for (const config of CAR_CONFIGS) {
            const rect = this.getCarRect(config.id);
            fitSprite(this.carSprites[config.id], rect.width, rect.height);
            this.cars[config.id].position.set(rect.x + rect.width / 2, rect.y + rect.height / 2);
            this.cars[config.id].rotation = 0;
            this.cars[config.id].alpha = this.carState[config.id].locked ? 0.85 : 1;
        }

        this.updateCarInteractivity();
    }

    private updateCarInteractivity(): void {
        for (const config of CAR_CONFIGS) {
            const enabled =
                !this.carState[config.id].locked &&
                !this.carState[config.id].moving &&
                !this.collisionStarted &&
                !this.finalSceneVisible;

            this.cars[config.id].interactive = enabled;
            this.cars[config.id].buttonMode = enabled;
        }
    }

    private drawHint(): void {
        if (!this.layout) {
            return;
        }

        this.stopHintTweens();

        if (this.hintDismissed || this.finalSceneVisible) {
            this.hint.visible = false;
            this.hint.alpha = 0;
            return;
        }

        const size = Math.max(42, Math.round(this.layout.redCar.width * 0.72));
        const start = getRectCenter(this.layout.redCar);
        const target = getRectCenter(this.layout.slots[RED_CAR_CONFIG.targetSlotIndex]);

        fitSprite(this.hint, size, size);
        this.hint.alpha = 1;
        this.hint.visible = true;
        this.hint.position.set(start.x, start.y);

        this.startHintAnimation(start, target);
    }

    private startHintAnimation(start: Point, target: Point): void {
        this.hint.position.set(start.x, start.y);

        this.hintMoveTween = new Tween(this.hint.position, this.tweenGroup)
            .to({ x: target.x, y: target.y }, MainScene.HINT_MOVE_DURATION)
            .delay(MainScene.HINT_START_DELAY)
            .repeat(Infinity)
            .repeatDelay(MainScene.HINT_REPEAT_DELAY)
            .easing(Easing.Quadratic.InOut)
            .onRepeat(() => {
                this.hint.position.set(start.x, start.y);
            })
            .start();
    }

    private readonly dismissHint = (): void => {
        if (this.hintDismissed) {
            return;
        }

        this.hintDismissed = true;
        this.stopHintTweens();

        this.hintFadeTween = new Tween(this.hint, this.tweenGroup)
            .to({ alpha: 0 }, MainScene.HINT_FADE_DURATION)
            .easing(Easing.Quadratic.Out)
            .onStart(() => {
                this.hint.visible = true;
            })
            .onComplete(() => {
                this.hint.visible = false;
            })
            .start();
    };

    private drawUi(): void {
        if (!this.layout) {
            return;
        }

        const yellowLabel = getParkingLabelMetrics(this.layout, 1);
        const redLabel = getParkingLabelMetrics(this.layout, 2);

        this.parkingLabels.yellow.position.set(yellowLabel.x, yellowLabel.y);
        this.parkingLabels.yellow.style.fontSize = yellowLabel.fontSize;

        this.parkingLabels.red.position.set(redLabel.x, redLabel.y);
        this.parkingLabels.red.style.fontSize = redLabel.fontSize;
    }

    private drawFailOverlay(): void {
        if (!this.layout) {
            return;
        }

        const failWidth = getFailOverlayWidth(this.layout);

        this.failOverlay.position.set(this.layout.screenWidth / 2, this.layout.screenHeight / 2);
        fitSprite(this.failSprite, failWidth, failWidth * 0.6);
    }

    private showFailOverlay(): void {
        this.stopOverlayTweens();

        this.failOverlay.visible = true;
        this.failOverlay.alpha = 0;
        this.failOverlay.scale.set(0.6);

        this.overlayTweens.push(
            new Tween(this.failOverlay, this.tweenGroup)
                .to({ alpha: 1 }, MainScene.FAIL_ANIMATION_DURATION)
                .easing(Easing.Quadratic.Out)
                .onUpdate(() => {
                    const scale = 0.6 + 0.4 * this.failOverlay.alpha;
                    this.failOverlay.scale.set(scale);
                })
                .onComplete(() => {
                    this.failOverlay.alpha = 1;
                    this.failOverlay.scale.set(1);
                })
                .start()
        );
    }

    private hideFailOverlay(): void {
        this.overlayTweens.push(
            new Tween(this.failOverlay, this.tweenGroup)
                .to({ alpha: 0 }, MainScene.FAIL_OUT_DURATION)
                .easing(Easing.Quadratic.In)
                .onComplete(() => {
                    this.failOverlay.visible = false;
                })
                .start()
        );
    }

    private drawFinalOverlay(): void {
        if (!this.layout) {
            return;
        }

        const metrics = getFinalOverlayMetrics(this.layout);

        this.finalDim.clear();
        this.finalDim.beginFill(COLORS.dim, 1);
        this.finalDim.drawRect(0, 0, this.layout.screenWidth, this.layout.screenHeight);
        this.finalDim.endFill();

        fitSprite(this.finalLogo, metrics.logoMaxWidth, metrics.logoMaxHeight);
        fitSprite(this.finalButton, metrics.buttonMaxWidth, metrics.buttonMaxHeight);
    }

    private showFinalScene(): void {
        if (!this.layout) {
            return;
        }

        this.finalSceneVisible = true;
        this.stopIdleTimer();
        this.updateCarInteractivity();
        this.stopOverlayTweens();

        const metrics = getFinalOverlayMetrics(this.layout);
        const { centerX, logoY, buttonCenterY } = metrics;

        const baseLogoScale = this.finalLogo.scale.x;
        const baseButtonScale = this.finalButton.scale.x;

        this.finalOverlay.visible = true;
        this.finalDim.alpha = 0;

        this.finalLogo.alpha = 0;
        this.finalLogo.position.set(
            -this.finalLogo.width * 0.5 - MainScene.LOGO_ENTER_OFFSET_X,
            logoY + MainScene.LOGO_START_OFFSET_Y
        );
        this.finalLogo.scale.set(baseLogoScale * MainScene.LOGO_START_SCALE);
        this.finalLogo.rotation = -0.04;

        this.finalButton.alpha = 0;
        this.finalButton.position.set(centerX, buttonCenterY + 56);
        this.finalButton.scale.set(baseButtonScale * MainScene.BUTTON_START_SCALE);

        const dimTween = new Tween(this.finalDim, this.tweenGroup)
            .to({ alpha: MainScene.FINAL_DIM_ALPHA }, MainScene.DIM_ANIMATION_DURATION)
            .easing(Easing.Quadratic.Out)
            .start();

        const logoEnterTween = new Tween(
            {
                scale: baseLogoScale * MainScene.LOGO_START_SCALE,
                alpha: 0,
                x: -this.finalLogo.width * 0.5 - MainScene.LOGO_ENTER_OFFSET_X,
                y: logoY + MainScene.LOGO_START_OFFSET_Y,
                rotation: -0.04
            },
            this.tweenGroup
        )
            .to(
                {
                    scale: baseLogoScale * MainScene.LOGO_OVERSHOOT_SCALE,
                    alpha: 1,
                    x: centerX,
                    y: logoY,
                    rotation: 0.02
                },
                MainScene.LOGO_ENTER_DURATION
            )
            .easing(Easing.Back.Out)
            .onUpdate((state) => {
                this.finalLogo.alpha = state.alpha;
                this.finalLogo.position.x = state.x;
                this.finalLogo.position.y = state.y;
                this.finalLogo.scale.set(state.scale);
                this.finalLogo.rotation = state.rotation;
            });

        const logoSettleTween = new Tween(
            {
                scale: baseLogoScale * MainScene.LOGO_OVERSHOOT_SCALE,
                x: centerX,
                rotation: 0.02
            },
            this.tweenGroup
        )
            .to(
                { scale: baseLogoScale, x: centerX, rotation: 0 },
                MainScene.LOGO_SETTLE_DURATION
            )
            .easing(Easing.Quadratic.Out)
            .onUpdate((state) => {
                this.finalLogo.scale.set(state.scale);
                this.finalLogo.position.x = state.x;
                this.finalLogo.rotation = state.rotation;
            })
            .onComplete(() => {
                this.playLogoShake(centerX);
                this.showFinalButton(centerX, buttonCenterY, baseButtonScale);
            });

        logoEnterTween.chain(logoSettleTween);

        dimTween.start();
        logoEnterTween.start();

        this.overlayTweens.push(dimTween, logoEnterTween, logoSettleTween);
    }

    private playLogoShake(centerX: number): void {
        const leftTween = new Tween(this.finalLogo, this.tweenGroup)
            .to({ x: centerX - 18, rotation: -MainScene.LOGO_SHAKE_ROTATION }, MainScene.LOGO_SHAKE_DURATION)
            .easing(Easing.Quadratic.InOut)
            .start();

        const rightTween = new Tween(this.finalLogo, this.tweenGroup)
            .to({ x: centerX + 14, rotation: MainScene.LOGO_SHAKE_ROTATION }, MainScene.LOGO_SHAKE_DURATION)
            .easing(Easing.Quadratic.InOut);

        const settleTween = new Tween(this.finalLogo, this.tweenGroup)
            .to({ x: centerX, rotation: 0 }, MainScene.LOGO_SHAKE_DURATION)
            .easing(Easing.Quadratic.Out);

        leftTween.chain(rightTween);
        rightTween.chain(settleTween);

        this.overlayTweens.push(leftTween, rightTween, settleTween);
    }

    private showFinalButton(centerX: number, centerY: number, baseButtonScale: number): void {
        this.finalButton.position.set(centerX, centerY + 48);
        this.finalButton.scale.set(baseButtonScale * MainScene.BUTTON_START_SCALE);
        this.finalButton.alpha = 0;

        const state = {
            y: centerY + 48,
            alpha: 0,
            scale: baseButtonScale * MainScene.BUTTON_START_SCALE
        };

        this.overlayTweens.push(
            new Tween(state, this.tweenGroup)
                .to(
                    {
                        y: centerY,
                        alpha: 1,
                        scale: baseButtonScale * MainScene.BUTTON_END_SCALE
                    },
                    MainScene.BUTTON_ENTER_DURATION
                )
                .easing(Easing.Quadratic.Out)
                .onUpdate((current) => {
                    this.finalButton.position.y = current.y;
                    this.finalButton.alpha = current.alpha;
                    this.finalButton.scale.set(current.scale);
                })
                .onComplete(() => {
                    this.finalButton.scale.set(baseButtonScale * MainScene.BUTTON_END_SCALE);
                })
                .start()
        );
    }

    private readonly handlePlayNow = (): void => {
        this.registerInteraction();
        window.location.assign("https://roasup.com");
    };

    private readonly handleSceneInteraction = (): void => {
        this.registerInteraction();
    };

    private registerInteraction(): void {
        if (this.finalSceneVisible || this.collisionStarted) {
            return;
        }

        this.restartIdleTimer();
    }

    private restartIdleTimer(): void {
        this.stopIdleTimer();

        this.idleTimer = setTimeout(() => {
            if (this.finalSceneVisible || this.collisionStarted) {
                return;
            }

            this.dismissHint();
            this.showFinalScene();
        }, MainScene.IDLE_TIMEOUT);
    }


    private stopHintTweens(): void {
        this.hintMoveTween?.stop();
        this.hintFadeTween?.stop();
        this.hintMoveTween = null;
        this.hintFadeTween = null;
    }

    private stopMovementTweens(): void {
        for (const tween of this.movementTweens) {
            tween.stop();
        }

        this.movementTweens = [];
    }

    private stopCrashTweens(): void {
        for (const tween of this.crashTweens) {
            tween.stop();
        }

        this.crashTweens = [];
    }

    private stopOverlayTweens(): void {
        for (const tween of this.overlayTweens) {
            tween.stop();
        }

        this.overlayTweens = [];
    }

    private stopFailTimer(): void {
        if (!this.failTimer) {
            return;
        }

        clearTimeout(this.failTimer);
        this.failTimer = null;
    }

    private stopIdleTimer(): void {
        if (!this.idleTimer) {
            return;
        }

        clearTimeout(this.idleTimer);
        this.idleTimer = null;
    }

    private stopAllAnimations(): void {
        this.stopHintTweens();
        this.stopMovementTweens();
        this.stopCrashTweens();
        this.stopOverlayTweens();
        this.stopFailTimer();
        this.stopIdleTimer();

        this.failOverlay.visible = false;
        this.failOverlay.alpha = 0;
        this.failOverlay.scale.set(1);

        this.finalOverlay.visible = false;
        this.finalDim.alpha = 0;
        this.finalLogo.alpha = 0;
        this.finalButton.alpha = 0;
    }

    private getDrawnPath(carId: CarId): PathEntry | undefined {
        return this.drawnPaths.find((path) => path.carId === carId);
    }

    private getCarRect(carId: CarId): Rect {
        if (!this.layout) {
            throw new Error("Layout is not initialized");
        }

        return carId === "red" ? this.layout.redCar : this.layout.yellowCar;
    }

}
