/**
 * Register hooks for integrating with the Visual Active Effects module.
 */
export function registerVisualActiveEffects() {
    Hooks.on("visual-active-effects.createEffectButtons", (effect, buttons) => {
        const { statusCounter } = effect;
        if (!statusCounter) return;

        buttons.push({
            label: game.i18n.localize("statuscounter.config.title"),
            callback: () => statusCounter.configure(),
        });
    });

    Hooks.on("renderVisualActiveEffects", (app, html) => {
        const counterColor = game.settings.get("statuscounter", "counterColor").replace("#", "");
        const effects = html[0].querySelectorAll(".effect-item");
        for (const effectElement of effects) {
            const { effectUuid } = effectElement.dataset;
            if (!effectUuid) continue;

            const effect = fromUuidSync(effectUuid, { strict: false });
            if (!effect?.statusCounter?.visible) continue;

            effectElement.querySelector(".effect-icon:not(.temporary)")?.insertAdjacentHTML(
                "beforeend",
                `<div class='badge vae-sic-counter' style='color: #${counterColor};'>${effect.statusCounter.displayValue}</div>`,
            );
        }
    });
}

/**
 * Register hooks for integrating with the Dynamic Active Effects module.
 */
export function registerDynamicActiveEffects() {
    Hooks.on("preCreateActiveEffect", (document) => {
        if (document.getFlag("dae", "stackable")?.startsWith("count")) {
            const dataSource = document.getFlag("statuscounter", "config")?.dataSource;
            if (dataSource === "flags.dae.stacks") return;

            // Use Dynamic Active Effects stack count for its stackable effects.
            document.updateSource({ "flags.statuscounter.config.dataSource": "flags.dae.stacks" });
            if (document.flags.dae?.stacks === undefined) {
                document.updateSource({ "flags.dae.stacks": document.getFlag("statuscounter", "value") });
            }
        }
    });

    Hooks.on("preUpdateActiveEffect", (document, changes) => {
        const stackType = foundry.utils.getProperty(changes, "flags.dae.stackable");
        if (!stackType) return;

        if (stackType.startsWith("count")) {
            _changeDataSource(document, changes, "flags.dae.stacks", "flags.statuscounter.value");
        } else {
            _changeDataSource(document, changes, "flags.statuscounter.value", "flags.dae.stacks");
        }
    });
}

/**
 * Modifies the given document update to change the status counter's data source.
 * @param {Document} document The document that is being updated.
 * @param {object} changes The data changes of the update.
 * @param {string} dataSource The new data source to configure.
 * @param {string} originalDataSource The original data source to replace. If the document's current data source is
 *  different from this, no changes are made.
 */
function _changeDataSource(document, changes, dataSource, originalDataSource) {
    const { statusCounter } = document;
    if (!statusCounter || statusCounter.dataSource !== originalDataSource) return;

    foundry.utils.setProperty(changes, "flags.statuscounter.config.dataSource", dataSource);
    if (foundry.utils.getProperty(document, dataSource) === undefined) {
        foundry.utils.setProperty(changes, dataSource, statusCounter._sourceValue);
    }
}
