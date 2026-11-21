import StatusCounter from "./counter.js";
import { getEffectId } from "./effectUtils.js";
import { getDefaultConfig } from "./settings.js";

/**
 * Map of registered counter types and their implementation class.
 * @type {object}
 */
const counterTypes = {
    default: StatusCounter,
};

/**
 * Map of status ids and their default counter type.
 * @type {object}
 */
const statusTypes = {};

/**
 * Map of status ids and their next creation value.
 * @type {Map.<string, object>}
 */
const creationQueue = new Map();

/**
 * Initializes hooks and overrides to enable counter functionality.
 */
export function initializeCounters() {
    // Add effect getter to create and cache counter instances.
    Object.defineProperty(CONFIG.ActiveEffect.documentClass.prototype, "statusCounter", {
        get: function () {
            if (!this._statusCounter) {
                const data = this.getFlag("statuscounter", "config") ?? {};
                const [statusId] = this.statuses;
                const cls = counterTypes[data.type ?? statusTypes[statusId] ?? "default"] ?? StatusCounter;
                this._statusCounter = new cls(this, data);
            }

            return this._statusCounter;
        },
    });

    // Register hook to create default data on effect creation.
    Hooks.on("preCreateActiveEffect", effect => {
        _createDocumentCounter(effect, getEffectId(effect));
    });

    if (game.system.id === "sfrpg") {
        Object.defineProperty(CONFIG.Item.documentClass.prototype, "statusCounter", {
            get: function () {
                if (this.type !== "effect") return null;
                if (!this._statusCounter) {
                    const data = this.getFlag("statuscounter", "config") ?? {};
                    const cls = counterTypes[data.type ?? "default"]?.cls ?? StatusCounter;
                    this._statusCounter = new cls(this, data);
                }

                return this._statusCounter;
            },
        });

        Hooks.on("preCreateItem", item => {
            if (item.actor?._isStatusEffect(item.name.toLowerCase()) && !item.actor?.hasCondition(item.name.toLowerCase())) _createDocumentCounter(item, item.name.toLowerCase());
        });
    }

    // Extend add and multiply operations on active effects.
    if (game.modules.get("lib-wrapper")?.active) {
        // Override using libWrapper: https://github.com/ruipin/fvtt-lib-wrapper
        libWrapper.register("statuscounter", "CONFIG.ActiveEffect.documentClass.applyChange",
            function (wrapped, actor, change, options) {
                _multiplyChange(change);
                return wrapped(actor, change, options);
            }, "WRAPPER");
        libWrapper.register("statuscounter", "CONFIG.Actor.documentClass.prototype.onUpdateEffectDurations",
            function (effects, event, context) {
                _refreshEffectDurations(this, effects);
            }, "LISTENER");
    } else {
        // Manual override.
        const ActiveEffect = foundry.documents.ActiveEffect.implementation;
        const originalApplyChange = ActiveEffect.applyChange;
        ActiveEffect.applyChange = function (actor, change, options) {
            _multiplyChange(change);
            return originalApplyChange.apply(this, [actor, change, options]);
        }

        const Actor = foundry.documents.Actor.implementation;
        const originalDurationCallback = Actor.prototype.onUpdateEffectDurations;
        Actor.prototype.onUpdateEffectDurations = async function (effects, event, context) {
            _refreshEffectDurations(this, effects);
            return originalDurationCallback.apply(this, arguments);
        }
    }
}

/**
 * Adds a new counter type, backed by the given class.
 * @param {string} type The type for which the class is used.
 * @param {*} cls The class implementing the counter type.
 * @param {string[]?} An statusIds An optional array of status ids that this type will be used for by default.
 */
export function addCounterType(type, cls, statusIds = []) {
    counterTypes[type] = cls;
    for (const statusId of statusIds) statusTypes[statusId] = type;
}

/**
 * @see counterTypes
 */
export function getCounterTypes() {
    return counterTypes;
}

/**
 * Stores the given value for the next creation of an effect with the given id.
 * @param {Token} token The token that the effect will be created for.
 * @param {string} statusId The id of the created effect's status.
 * @param {number} value The value of the counter.
 * @param {boolean} alt Invert the creation of a value or duration.
 */
export function queueCreation(token, statusId, value, alt) {
    creationQueue.set(`${token.actor?.uuid}-${statusId}`, { value, alt });
}

/**
 * Fetches any stored creation data for the given document and removes it from the queue.
 * @param {Document} document The effect to create.
 * @param {string} statusId The id of the created effect's status.
 * @returns {object?} The creation data for the effect or null if no creation was queued.
 */
export function unqueueCreation(document, statusId) {
    const statusKey = `${document.parent?.uuid}-${statusId}`;
    const entry = creationQueue.get(statusKey);
    creationQueue.delete(statusKey);
    return entry;
}

/**
 * Multiplies the delta value of the given ActiveEffect change by the counter's stack count.
 * @param {foundry.documents.types.ActiveEffectChangeData} change The change to multiply.
 */
function _multiplyChange(change) {
    if (change.effect?.statusCounter && ["add", "subtract", "multiply"].includes(change.type)) {
        change.value = change.effect.statusCounter._multiplyDelta(change.value);
    }
}

/**
 * Adds default counter data to the given document's source.
 * @param {Document} document The document that is being created.
 * @param {string} statusId The id of the status that the document represents.
 */
function _createDocumentCounter(document, statusId) {
    let entry = unqueueCreation(document, statusId);
    if (!entry && document.flags?.statuscounter) return; // Don't touch copied effects with existing data.
    entry ??= { value: 1, alt: false };

    // Load and merge defaults from settings.
    const type = statusTypes[statusId] ?? "default";
    const defaultData = {
        value: entry.value,
        config: getDefaultConfig(statusId),
    };

    // Apply default unit unless the effect already has a configured duration.
    if (defaultData.config.durationUnit) {
        if (!document.isTemporary) {
            document.updateSource({ "duration.units": defaultData.config.durationUnit });
        }

        delete defaultData.config.durationUnit;
    }

    // When holding alt, invert the duration behavior of the default configuration.
    if (entry.alt) defaultData.config.modifyDuration = !defaultData.config.modifyDuration;

    // Finalize data with implementing class.
    const cls = counterTypes[type] ?? StatusCounter;
    cls.create(document, defaultData);

    // Revert the inversion used for initializing counter data.
    if (entry.alt) document.updateSource({ "flags.statuscounter.config.modifyDuration": !defaultData.config.modifyDuration });
}

/**
 * Determines if any of the given effects has a visible duration and refreshes the effects accordingly.
 * @param {foundry.documents.Actor} actor The parent actor of the effects.
 * @param {foundry.documents.ActiveEffect[]} effects The effects that changed their duration.
 */
function _refreshEffectDurations(actor, effects) {
    const SHOW_ICON = CONST.ACTIVE_EFFECT_SHOW_ICON;
    const hasDisplayedDurations = effects.some(e => {
        const hasIcon = e.showIcon === SHOW_ICON.ALWAYS || (e.showIcon === SHOW_ICON.CONDITIONAL && e.isTemporary);
        return hasIcon && e.statusCounter.displayDuration !== null;
    });
    if (hasDisplayedDurations) actor.getActiveTokens().forEach(token => token.renderFlags.set({ refreshEffects: true }));
}
