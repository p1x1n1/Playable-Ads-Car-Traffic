import { Game } from "./game/Game";
import "./styles/styles.css";

function bootstrap(): void {
  const game = new Game();
  game.init();
}

try {
  bootstrap();
} catch (error) {
  console.error("Failed to start app:", error);
}
