import CounterConfig from "./counterConfig.js";
import { createDuration, getRemainingDuration } from "./effectUtils.js";

export default class StatusCounter {
    /**
     * The counter's parent effect.
     * @type {ActiveEffect}
     */
    parent;

    /**
     * The type of the counter.
     * @type {string}
     */
    type;

    /**
     * @returns {object} The configuration of the counter.
     */
    get config() {
        return this.parent.getFlag("statuscounter", "config") ?? {};
    }

    /**
     * @returns {string} The path to the counter's source value.
     */
    get dataSource() {
        return this.config.dataSource ?? "flags.statuscounter.value";
    }

    /**
     * Indicates whether the counter's value may become negative.
     * @type {boolean}
     */
    // allowNegative = false;

    /**
     * @returns {boolean} Indicates whether the counter should multiply the parent effect's changes.
     */
    get multiplyEffect() {
        return this.config.multiplyEffect ?? false;
    }

    /**
     * @returns {boolean} Indicates whether setting values changes the duration instead of the data source.
     */
    get modifyDuration() {
        return this.config.modifyDuration ?? false;
    }

    /**
     * @returns {string?} The unit for displaying the effect's duration.
     */
    get durationUnit() {
        return this.parent.duration.units;
    }

    constructor(parent, data) {
        this.parent = parent;
        this.type = data.type ?? "default";
    }

    /**
     * @returns {string} A human readable name for this counter type.
     */
    static get label() {
        return game.i18n.localize("statuscounter.config.type.default");
    }

    /**
     * Checks if this counter type can be used for the given effect.
     * @param {Document} parent The effect to check.
     * @returns {boolean} True if this counter type can be used, false otherwise.
     */
    static allowType(parent) {
        return true;
    }

    /**
     * Applies data for a new counter to the given document's source.
     * @param {Document} document The document that is being created.
     * @param {object} data The data to create the counter with.
     */
    static create(document, data) {
        // Apply duration instead of value.
        if (data.config.modifyDuration) {
            const durationUpdate = createDuration(document, data.value, document.duration.units);
            document.updateSource(durationUpdate);
            data.value = 1;
            data.visible = false;
        }

        data.visible ??= data.value > 1 || game.settings.get("statuscounter", "displayOne") === "always";

        if (data.config.hasOwnProperty("dataSource")) {
            document.updateSource({ [data.config.dataSource]: data.value });
        }

        document.updateSource({ "flags.statuscounter": data });
    }

    /**
     * Applies data for a modified counter to the given document update.
     * @param {Document} document The document that is being updated.
     * @param {object} changes The changes of the update.
     */
    static update(document, changes) {
        if (foundry.utils.hasProperty(changes, "flags.statuscounter.visible")) return;

        const { statusCounter } = document;
        if (!statusCounter || !statusCounter.dataSource) return;

        // Refresh visibility when an external data source changes.
        const value = foundry.utils.getProperty(changes, statusCounter.dataSource);
        if (value !== undefined) {
            foundry.utils.setProperty(changes, "flags.statuscounter.visible", statusCounter._isVisible(value));
        }
    }

    /**
     * Creates a new canvas font for rendering the counter's value.
     * @param {number} size The target size of the font.
     * @returns {PIXI.TextStyle} The font to use.
     */
    static createFont(size) {
        const font = CONFIG.canvasTextStyle.clone();
        font.fontSize = size;
        font.fill = `#${game.settings.get("statuscounter", "counterColor").replace('#', '')}`;
        return font;
    }

    /**
     * Creates a new canvas font for rendering the counter's duration.
     * @param {number} size The target size of the font.
     * @returns {PIXI.TextStyle} The font to use.
     */
    static createDurationFont(size) {
        const font = this.createFont(size);
        font.fill = `#${game.settings.get("statuscounter", "countdownColor").replace('#', '')}`;
        return font;
    }

    /**
     * @returns {boolean} True if the value counter should be displayed, false otherwise.
     */
    get visible() {
        return this.parent.getFlag("statuscounter", "visible") ?? false;
    }

    /**
     * @returns {number?} The counter value to display.
     */
    get displayValue() {
        return foundry.utils.getProperty(this.parent, this.dataSource) ?? 1;
    }

    /**
     * @returns {number} The source value of the counter.
     */
    get _sourceValue() {
        return foundry.utils.getProperty(this.parent._source, this.dataSource)
            ?? this.displayValue
            ?? 1;
    }

    /**
     * Updates the value of the counter's data source.
     * @param {number} value The value to set.
     * @returns {Promise} A promise representing the effect update.
     */
    setValue(value) {
        // if (!this.allowNegative) value = Math.max(0, value);
        if (this._isNegative(value)) return this._deleteParent();

        return this.parent.update({
            [this.dataSource]: value,
            "flags.statuscounter.visible": this._isVisible(value),
        });
    }

    /**
     * Increments the value or duration of the counter by 1.
     * @param {boolean} [alt=false] Toggle the modification of the value or the duration.
     * @returns {Promise} A promise representing the effect update.
     */
    increment(alt = false) {
        return this._shouldModifyDuration(alt) ? this.setDuration(Math.max(0, this._sourceDuration) + 1) : this.setValue(this._sourceValue + 1);
    }

    /**
     * Decrements the value or duration of the counter by 1.
     * @param {boolean} [alt=false] Toggle the modification of the value or the duration.
     * @returns {Promise} A promise representing the effect update.
     */
    decrement(alt = false) {
        return this._shouldModifyDuration(alt) ? this.setDuration(this._sourceDuration - 1) : this.setValue(this._sourceValue - 1);
    }

    /**
     * Updates the value or duration of the counter.
     * @param {number} value The value to set.
     * @param {boolean} [alt=false] Toggle the modification of the value or the duration. 
     * @returns {Promise} A promise representing the effect update.
     */
    set(value, alt = false) {
        return this._shouldModifyDuration(alt) ? this.setDuration(value) : this.setValue(value);
    }

    /**
     * @returns {number?} The remaining duration to display.
     */
    get displayDuration() {
        if (this.hideDuration) return null;
        const remaining = getRemainingDuration(this.parent);
        return remaining === null ? null : Math.ceil(remaining);
    }

    /**
     * @returns {string} A human-readable string representing the {@link displayDuration}.
     */
    get renderedDuration() {
        const { displayDuration } = this;
        if (displayDuration === null) return "";
        if (displayDuration <= 0) return "X";
        return `${displayDuration}`;
    }

    /**
     * @returns {number} The source duration of the effect.
     */
    get _sourceDuration() {
        return getRemainingDuration(this.parent) ?? 0;
    }

    /**
     * Updates the duration of the counter's effect.
     * @param {number} value The duration to set.
     * @returns {Promise} A promise representing the effect update.
     */
    setDuration(value) {
        if (this._isOver(value)) return this._deleteParent();
        if (this.parent.start) {
            // Only change the value when updating an existing duration.
            const delta = value - this._sourceDuration;
            return this.parent.update({
                duration: {
                    value: this.parent._source.duration.value + delta,
                    expired: false,
                },
            });
        }

        const durationUpdate = createDuration(this.parent, value, this.durationUnit);
        return this.parent.update(durationUpdate);
    }

    /**
     * Opens the configuration for this counter.
     * @returns {Promise} A promise representing the configuration rendering.
     */
    configure() {
        if (!this.parent.id) {
            ui.notifications.warn(
                `Status Icon Counters | ${game.i18n.format("statuscounter.config.localEffect", { name: this.parent.name })}`
            );
            return Promise.resolve();
        }

        return new CounterConfig({ document: this.parent }).render(true);
    }

    /**
     * Checks if the counter's value would become 0 when setting the given value.
     * @param {number} value The value to check.
     * @returns {boolean} True if the new value would be 0 or lower, false otherwise.
     */
    _isNegative(value) {
        // if (this.allowNegative) return false;
        const delta = this.displayValue - this._sourceValue;
        return value + delta <= 0;
    }

    /**
     * Checks if the effect's duration would become 0 when setting the given duration.
     * @param {number} duration The duration to check.
     * @returns {boolean} True if the new duration would be 0 or lower, false otherwise.
     */
    _isOver(duration) {
        return duration <= 0;
    }

    /**
     * Determines if an operation should modify the value or the duration.
     * @param {boolean} alt Toggle the modification of the value or the duration. 
     * @returns True if the duration should be modified, false if the value should be modified.
     */
    _shouldModifyDuration(alt) {
        return alt ? !this.modifyDuration : this.modifyDuration;
    }

    /**
     * Removes the parent effect from its actor.
     * @returns {Promise} A promise representing the deletion.
     */
    _deleteParent() {
        if (game.system.id === "sfrpg" && this.parent.actor?.hasCondition(this.parent.name.toLowerCase())) {
          return this.parent.actor.setCondition(this.parent.name.toLowerCase(), false);
        }

        return this.parent.transfer ? this.parent.update({ disabled: true }) : this.parent.delete();
    }

    /**
     * Multiplies the given delta value with the counter's value.
     * @param {*} delta The delta value provided by FoundryVTT.
     * @returns {*} The multiplied delta value.
     */
    _multiplyDelta(delta) {
        return this.multiplyEffect && typeof (delta) === "number" ? delta * this.displayValue : delta;
    }

    /**
     * Determines if the counter should be visible after changing to the given value.
     * @param {number} value The new value to display.
     * @returns {boolean} Whether the counter should be visible.
     */
    _isVisible(value) {
        if (value > 1) return true;

        const displayOne = game.settings.get("statuscounter", "displayOne");
        return displayOne === "always" || displayOne === "countdown" && this._sourceValue > 1;
    }
}
