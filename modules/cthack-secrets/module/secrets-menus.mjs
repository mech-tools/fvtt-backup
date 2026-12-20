export default class SecretsMenus {
  static toggleSuivi(status) {
    // Fonction pour afficher/cacher l'application de suivi
    if (status) {
      if (!foundry.applications.instances.has("cthack-application-secrets")) {
        game.system.applicationSuivi.render(true)
      }
    } else {
      if (foundry.applications.instances.has("cthack-application-secrets")) {
        game.system.applicationSuivi.close()
      }
    }
  }
}
