/* Подключается на каждой странице сайта */
import { startEffects } from "./effects.js";
import { startSettings } from "./settings.js";
import { startTabPage } from "./tab-page.js";
import { startTelegram } from "./telegram.js";

startTelegram(); // первым: пока адрес ещё с данными Telegram
startEffects();
startSettings();
startTabPage();
