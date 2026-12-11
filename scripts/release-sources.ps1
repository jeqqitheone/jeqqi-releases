function Get-ReleaseSources {
    $roots=@('src/frontend','src/shared','src-tauri/src','src-tauri/permissions','src-tauri/icons','controller','scripts','tools','quals','cloud')
    $paths=@(& rg --files @roots)+@('AGENTS.md','.gitignore','src-tauri/Cargo.toml','src-tauri/Cargo.lock','src-tauri/tauri.conf.json','src-tauri/tauri.dev.conf.json','src-tauri/build.rs','src-tauri/capabilities/default.json','package.json','package-lock.json','vite.config.mts','vite.web.config.mts','firebase.web.json','tsconfig.frontend.json','vitest.config.mts','docs/language-intentional-quotes.json','docs/element-layout-source-inventory.json','docs/achievement-rarity-audit.json','docs/achievement-registry.json','docs/cold-turkey-disposable-unlocked-plan.json','docs/prayer-alerts-quran-evidence.json','docs/leesburg-prayer-fixture.json','docs/islamicfinder-comparison.json')
    if ($LASTEXITCODE -ne 0) { throw 'Release source inventory failed.' }
    @($paths | Sort-Object -Unique | ForEach-Object { [ordered]@{path=$_;sha256=(Get-FileHash -LiteralPath $_).Hash} })
}
