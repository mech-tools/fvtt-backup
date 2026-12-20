const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api

export default class SecretsSuivi extends HandlebarsApplicationMixin(ApplicationV2) {

  /** @inheritDoc */
  static DEFAULT_OPTIONS = {
    id: "cthack-application-secrets",
    tag: "form",
    window: {
      contentClasses: ["cthack-secrets-suivi"],
      title: "Suivi",
      controls: [],
      resizable: true,
    },
    position: {
      width: 1000,
      height: 400,
      top: 20,
      left: 300,
    },
    form: {
      handler: SecretsSuivi.#onSubmit,
      submitOnChange: true,
      closeOnSubmit: false,
    },
    actions: {
      rollCharbon: SecretsSuivi.#onRollCharbon,
      rollMateriaux: SecretsSuivi.#onRollMateriaux,
    },
  }

  /** @override */
  static PARTS = {
    main: {
      template: "modules/cthack-secrets/templates/suivi.hbs",
    },
  }

  /** @override */
  async _prepareContext() {
    const suivi = await game.settings.get("cthack-secrets", "suivi")
        
    const context = {
      fields: suivi.schema.fields,
      suivi,
      isGM: game.user.isGM,
      isPlayer: !game.user.isGM,
      hasCharbon: suivi.seayou.charbon !== "zero",
      hasMateriaux: suivi.seayou.materiaux !== "zero",
    }
    // console.log("context SecretsSuivi", context)
    return context
  }

  /**
   * Handle submission
   * @this {DocumentSheetV2}                      The handler is called with the application as its bound scope
   * @param {SubmitEvent} event                   The originating form submission event
   * @param {HTMLFormElement} form                The form element that was submitted
   * @param {FormDataExtended} formData           Processed data for the submitted form
   * @returns {Promise<void>}
   */
  static async #onSubmit(event, form, formData) {
    const suivi = await game.settings.get("cthack-secrets", "suivi")
    const data = foundry.utils.expandObject(formData.object)

    let indexSeayou
    // Clic sur Seayou
    if (event.target.dataset.indiceSeayou) {
      const indiceSeayou = parseInt(event.target.dataset.indiceSeayou)

      // Clic sur le premier bouton alors qu'il est déjà coché
      if (indiceSeayou === 0 && suivi.seayou.solidite.current === 1) {
        indexSeayou = 0
      } else indexSeayou = indiceSeayou + 1
    }
    if (indexSeayou === undefined || isNaN(indexSeayou)) indexSeayou = suivi.seayou.solidite.current

    let indexPorte
    // Clic sur porte
    if (event.target.dataset.indicePorte) {
      const indicePorte = parseInt(event.target.dataset.indicePorte)
      // Clic sur le premier bouton alors qu'il est déjà coché
      if (indicePorte === 0 && suivi.porte.current === 1) {
        indexPorte = 0
      } else indexPorte = indicePorte + 1
    }
    if (indexPorte === undefined || isNaN(indexPorte)) indexPorte = suivi.porte.current

    let newSuivi = {
      seayou: {
        materiaux: data.seayou.materiaux,
        charbon: data.seayou.charbon,
        solidite: {
          max: suivi.seayou.solidite.max,
          current: indexSeayou,
        },
      },
      porte: {
        max: suivi.porte.max,
        current: indexPorte,
      },
    }

    await game.settings.set("cthack-secrets", "suivi", newSuivi)

    this.render({ force: true })
  }

  static async #onRollCharbon(event, target) {
    const value = target.dataset.value
    const roll = new Roll(value)
    await roll.toMessage({ flavor: "Jet de réserve de charbon" })
  }

  static async #onRollMateriaux(event, target) {
    const value = target.dataset.value
    const roll = new Roll(value)
    await roll.toMessage({ flavor: "Jet de matériaux" })
  }
}
