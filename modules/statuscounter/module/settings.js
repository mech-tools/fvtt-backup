import DefaultCounterConfig from './defaultCounterConfig.js';
import { resetFontCache } from './rendering.js';

/**
 * List of system ids that are incompatible with the default mouse keybinds.
 * @type {Array.<string>}
 */
const noMouseSupportSystems = ["pf2e"]

/**
 * Registers the settings used by this module. These include key binds and counter display customization.
 */
export function registerSettings() {
	game.settings.register("statuscounter", "rebindMouseButtons", {
		name: game.i18n.localize("statuscounter.rebindMouseButtons.name"),
		hint: game.i18n.localize("statuscounter.rebindMouseButtons.hint"),
		scope: "world",
		config: true,
		type: Boolean,
		default: !noMouseSupportSystems.some(systemId => game.system.id === systemId),
        onChange: updateTokenHud,
	});

	game.settings.register("statuscounter", "rebindNumberKeys", {
		name: game.i18n.localize("statuscounter.rebindNumberKeys.name"),
		hint: game.i18n.localize("statuscounter.rebindNumberKeys.hint"),
		scope: "world",
		config: true,
		type: Boolean,
		default: true,
        onChange: updateTokenHud,
	});

    game.settings.register("statuscounter", "multiSelect", {
        name: game.i18n.localize("statuscounter.multiSelect.name"),
        hint: game.i18n.localize("statuscounter.multiSelect.hint"),
        scope: "user",
        config: true,
        type: Boolean,
        default: true,
    });

    game.settings.register("statuscounter", "defaultDurationUnit", {
        name: game.i18n.localize("statuscounter.defaultDurationUnit.name"),
        hint: game.i18n.localize("statuscounter.defaultDurationUnit.hint"),
        scope: "world",
        config: true,
        type: String,
        choices: {
            "years": "EFFECT.DURATION.UNITS.years",
            "months": "EFFECT.DURATION.UNITS.months",
            "days": "EFFECT.DURATION.UNITS.days",
            "hours": "EFFECT.DURATION.UNITS.hours",
            "minutes": "EFFECT.DURATION.UNITS.minutes",
            "seconds": "EFFECT.DURATION.UNITS.seconds",
            "rounds": "EFFECT.DURATION.UNITS.rounds",
            "rounds": "EFFECT.DURATION.UNITS.rounds",
            "turns": "EFFECT.DURATION.UNITS.turns",
        },
        default: "rounds",
    });

    game.settings.register("statuscounter", "defaultModifyDuration", {
        name: game.i18n.localize("statuscounter.defaultModifyDuration.name"),
        hint: game.i18n.localize("statuscounter.defaultModifyDuration.hint"),
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
    });

	game.settings.register("statuscounter", "displayOne", {
		name: game.i18n.localize("statuscounter.displayOne.name"),
		hint: game.i18n.localize("statuscounter.displayOne.hint"),
		scope: "world",
		config: true,
		type: String,
		choices: {
			"always": "statuscounter.displayOne.always",
			"countdown": "statuscounter.displayOne.countdown",
			"never": "statuscounter.displayOne.never"
		},
		default: "countdown",
        onChange: updateVisibility,
	});
	
	game.settings.register("statuscounter", "counterFontSize", {
		name: game.i18n.localize("statuscounter.counterFontSize.name"),
		hint: game.i18n.localize("statuscounter.counterFontSize.hint"),
		scope: "world",
		config: true,
		type: Number,
		default: 16,
        onChange: updateCounters,
	});
	
	game.settings.register("statuscounter", "counterColor", {
		name: game.i18n.localize("statuscounter.counterColor.name"),
		hint: game.i18n.localize("statuscounter.counterColor.hint"),
		scope: "world",
		config: true,
		type: String,
		default: "00ffff",
        onChange: updateCounters,
    });

    game.settings.register("statuscounter", "countdownColor", {
        name: game.i18n.localize("statuscounter.countdownColor.name"),
        hint: game.i18n.localize("statuscounter.countdownColor.hint"),
        scope: "world",
        config: true,
        type: String,
        default: "ffff00",
        onChange: updateCounters,
    });

    game.settings.register("statuscounter", "counterDefaults", {
        scope: "world",
        config: false,
        type: Object,
        default: {},
    });

    game.settings.registerMenu("statuscounter", "counterDefaults", {
        name: game.i18n.localize("statuscounter.counterDefaults.name"),
        hint: game.i18n.localize("statuscounter.counterDefaults.hint"),
        label: game.i18n.localize("statuscounter.counterDefaults.reset"),
        icon: "fas fa-bars",
        type: DefaultCounterConfig,
        restricted: true,
    });
}

/**
 * Fetches configured defaults for the status with the given id.
 * @param {string} statusId The id of the status to create.
 * @returns {object} The default configuration of the status.
 */
export function getDefaultConfig(statusId) {
    // Try loading stored defaults for the status.
    let statusConfig = game.settings.get("statuscounter", "counterDefaults")?.[statusId];
    if (statusConfig) {
        statusConfig = { ...statusConfig };
        statusConfig.durationUnit ??= game.settings.get("statuscounter", "defaultDurationUnit");
        return statusConfig;
    }

    // Create defaults from world settings.
    return {
        durationUnit: game.settings.get("statuscounter", "defaultDurationUnit"),
        hideDuration: false,
        modifyDuration: game.settings.get("statuscounter", "defaultModifyDuration"),
    };
}

/**
 * Refreshes the HUD of the token layer to reload the settings.
 */
function updateTokenHud() {
	canvas.tokens.hud.render();
}

/**
 * Updates the visibility of all counters with one stack.
 */
async function updateVisibility() {
    const displayOne = game.settings.get("statuscounter", "displayOne");
    for (const actor of game.actors) {
        for (const effect of actor.effects) {
            const counter = effect.statusCounter;
            if (counter.displayValue === 1
                && ((displayOne === "always" && !counter.visible) || (displayOne === "never" && counter.visible))) {
                await effect.update({ "flags.statuscounter.visible": !counter.visible });
            }
        }
    }
}

/**
 * Redraws the status effects (and counters) to display new settings.
 */
function updateCounters() {
    resetFontCache();
    for (const token of canvas.tokens.ownedTokens) token.drawEffects();
}