// Les tests attendent l’anglais, quelle que soit la langue de la machine.
beforeEach(() => {
  require("./src/stores/settingsStore").useSettingsStore.setState({ language: "en" });
});
