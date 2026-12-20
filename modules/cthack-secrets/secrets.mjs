/**
 * Module initialization and setup script for cthack-secrets.
 *
 * This script handles the initialization, settings registration, and various hooks for the cthack-secrets module.
 *
 * Imports:
 * - MonkeysNews: Handles news related functionalities.
 * - ModuleManagement: Manages module settings and updates.
 * - SecretsSuivi: Manages the application tracking.
 * - initControlButtons: Initializes control buttons.
 * - CONSTANTS: Contains module constants.
 *
 * Globals:
 * - CONSTANTS: Module constants are set to global scope.
 *
 * Hooks:
 * - init: Initializes the module, registers settings, and sets up Handlebars helpers.
 * - ready: Handles module import, updates, and CSS fixes. Initializes and renders the SecretsSuivi application.
 * - importAdventure: Handles adventure import.
 * - renderJournalSheet: Styles the journal entry if it is flagged as a secret.
 * - updateSetting: Renders the SecretsSuivi application when settings are updated.
 *
 * Handlebars Helpers:
 * - times: Iterates a block n times.
 * - checkSolidite: Checks solidity based on current and index.
 * - getCheckboxStyle: Returns the style of the checkbox based on the index.
 *
 * @module cthack-secrets
 */
import MonkeysNews from "./module/monkeys-news.mjs"
import ModuleManagement from "./module/module-management.mjs"
import SecretsSuivi from "./module/applications/suivi.mjs"
import SecretsMenus from "./module/secrets-menus.mjs"

import { CONSTANTS } from "./module/constants.mjs"

globalThis.CONSTANTS = CONSTANTS

let moduleManagement = await new ModuleManagement().withModuleId(CONSTANTS.MODULE_ID).withModuleVersion(CONSTANTS.MODULE_VERSION).withSystems(CONSTANTS.SYSTEMS)

let monkeysMessage = new MonkeysNews().withModuleId(CONSTANTS.MODULE_ID)

/*
 * Init Hook
 */
Hooks.once("init", async () => {
  console.log(CONSTANTS.LOG_HEADER + "Début de l'initialisation du module")

  moduleManagement.registerSettings()
  monkeysMessage.registerSettings()

  /* Partie spécifique au module */
  game.secrets = {
    menus: SecretsMenus,
  }

  Handlebars.registerHelper("times", function (n, block) {
    var accum = ""
    for (var i = 0; i < n; ++i) {
      // Pass the index to the block with block.fn
      accum += block.fn(i, { data: { index: i } })
    }
    return accum
  })

  Handlebars.registerHelper("checkSolidite", function (current, index) {
    return index < current
  })

  Handlebars.registerHelper("getCheckboxStyle", function (index) {
    if (index === 2 || index === 6 || index === 8) return "carre"
    else return "rond"
  })

  console.log(CONSTANTS.LOG_HEADER + "Fin de l'initialisation du module")
})

Hooks.on("ready", () => {
  // Si le module est activé pour la première fois, affiche la fenêtre d'importation de l'aventure
  if (!game.settings.get(CONSTANTS.MODULE_ID, CONSTANTS.SETTING_IMPORTED) && game.user.isGM) {
    moduleManagement.moduleImport(game.system.id)
  } else if (game.user.isGM) {
    let installedModuleVersion = game.settings.get(CONSTANTS.MODULE_ID, CONSTANTS.SETTING_MODULE_VERSION)
    // Si le module a déjà été installé et que c'est une nouvelle version, mise à jour du module
    if (game.settings.get(CONSTANTS.MODULE_ID, CONSTANTS.SETTING_IMPORTED) && foundry.utils.isNewerVersion(CONSTANTS.MODULE_VERSION, installedModuleVersion)) {
      moduleManagement.updateModule(game.system.id)
    }
  }

  // Fix temporaire pour la surcharge CSS sur The Forge
  let cssLink = $(`link[href^="https://"][href*="systems/cthack"][href$="cthack.css"]`)[0]
  if (cssLink) cssLink.href = "/systems/cthack/css/cthack.css"

  const nbPlayers = game.settings.get("cthack-secrets", "nbPlayers")
  const suivi = game.settings.get("cthack-secrets", "suivi")
  suivi.porte.max = 10 + 2 * nbPlayers
  game.settings.set("cthack-secrets", "suivi", suivi)

  game.system.applicationSuivi = new SecretsSuivi()

  if (game.user.isGM) {
    game.system.applicationSuivi.render({ force: true })
  } else {
    if (game.settings.get("cthack-secrets", "displaySeaYou")) {
      game.system.applicationSuivi.render({ force: true })
    }
  }

  monkeysMessage.sendChatMessage()
  console.log(CONSTANTS.LOG_HEADER + "Module " + CONSTANTS.MODULE_NAME + " prêt !")
})

/*
 * Import Adventure Hook
 */
Hooks.on("importAdventure", (adventure, formData, created, updated) => {
  // Import de l'aventure
  moduleManagement.adventureImport(game.system.id, adventure, created, updated)
})

/*
 * Hook renderCtHackSidebarMenu
 */
Hooks.on("renderCtHackSidebarMenu", async (application, html, context, options) => {
  let element = html.querySelector(".cthack.module")
  if (!element) element = html.querySelector(".cthack.system")

  if (element) {
    const statusSuivi = foundry.applications.instances.has("cthack-application-secrets")

    const renderedHtml = await foundry.applications.handlebars.renderTemplate("modules/cthack-secrets/templates/menu.hbs", {
      user: game.user,
      statusSuivi,
    })

    if (renderedHtml !== "") {
      element.insertAdjacentHTML("afterend", renderedHtml)

      const parentElement = element.parentElement
      const buttonSuivi = parentElement.querySelector(".icon-suivi")

      buttonSuivi.addEventListener("click", () => {
        const currentStatus = foundry.applications.instances.has("cthack-application-secrets")
        const newStatus = !currentStatus
        if (newStatus) {
          buttonSuivi.classList.add("active")
          buttonSuivi.setAttribute("data-tooltip", "Fermer le suivi")
          game.system.applicationSuivi.render(true)
        } else {
          buttonSuivi.classList.remove("active")
          buttonSuivi.setAttribute("data-tooltip", "Ouvrir le suivi")
          game.system.applicationSuivi.close()
        }
        game.secrets.menus.toggleSuivi(newStatus)
      })
    }
  }
})

/*
/* Render Journal Sheet Hook to style the Journal Entry
 */
Hooks.on("renderJournalEntrySheet", (application, element, context, options) => {
  if (application.document.getFlag("cthack-secrets", "isSecrets") === true) {
    element.classList.add("cthack-secrets-journal")
  }
})

/*
 * Update Setting Hook
 */
Hooks.on("updateSetting", async (setting, update, options, id) => {
  // console.log("updateSetting", setting, update, options, id)
  if (setting.key === "cthack-secrets.suivi") {
    if (game.user.isGM) {
      game.system.applicationSuivi.render({ force: true })
    } else {
      if (game.settings.get("cthack-secrets", "displaySeaYou")) {
        game.system.applicationSuivi.render({ force: true })
      }
    }
  }
})
