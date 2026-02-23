# Release Checklist

Before publishing to Chrome Web Store, Firefox Add-ons, and Edge Add-ons:

1. Update `manifest.json`:
`browser_specific_settings.gecko.id` should be a unique ID you own (required by AMO).
`version` should be bumped for each release.
2. Build:
`npm run build`
3. Package:
`npm run package`
This produces `release/acculi-chrome.zip`, `release/acculi-firefox.zip`, and `release/acculi-edge.zip`.
4. Store listings:
Provide store-required metadata (screenshots, privacy policy if needed, description, categories).
