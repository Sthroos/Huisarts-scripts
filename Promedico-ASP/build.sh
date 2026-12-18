#!/bin/bash

# Promedico ASP Helper - Build Script
#
# GEBRUIK:
#   ./build.sh                        # bouwt alle targets
#   ./build.sh all 1.9.3              # bouwt alles: unlisted=1.9.3, listed=1.9.4
#   ./build.sh firefox 1.9.3          # listed build versie 1.9.4 (unlisted+1)
#   ./build.sh firefox-unlisted 1.9.3 # unlisted build versie 1.9.3
#   ./build.sh firefox-dev            # debug build voor lokaal slepen (ongezind)
#   ./build.sh chrome                 # Chrome/Edge build
#
# OUTPUT:
#   dist/firefox/           → zip en upload handmatig naar addons.mozilla.org (listed)
#   dist/firefox.zip        → kant-en-klaar voor AMO upload
#   dist/firefox-unlisted/  → input voor AMO signing (--channel=unlisted)
#   dist/firefox-dev/       → lokaal testen (ongezind)
#   dist/firefox-dev.zip    → sleep naar Firefox Developer Edition
#   dist/chrome/            → uitgepakte Chrome/Edge-build
#   Promedico-Helper-Chrome.zip → Chrome Web Store + Edge (ook gebruikt door release.sh)
#
# FIREFOX VERSIES:
#   listed    → promedico-helper-dev@degrotedokter       — officiële store versie
#   unlisted  → promedico-helper-dev@degrotedokter   — testpc, auto-updates via updates.json
#   dev       → promedico-helper-dev@degrotedokter   — lokaal, ongezind
#
#   Alle drie delen bewust hetzelfde ID: de listed AMO-versie is ooit onder
#   promedico-helper-dev@degrotedokter gepubliceerd. Dat ID wijzigen betekent
#   opnieuw publiceren, waarna bestaande gebruikers de extensie kwijtraken.
#   Test daarom in een apart Firefox-profiel (bijv. Developer Edition).

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

TARGET=${1:-"all"}
VERSION=${2:-""}  # optioneel versienummer: dit wordt het UNLISTED versienummer

# Bereken listed versienummer (patch + 1 t.o.v. unlisted)
LISTED_VERSION=""
if [[ -n "$VERSION" ]]; then
    IFS='.' read -r maj min patch <<< "$VERSION"
    LISTED_VERSION="${maj}.${min}.$((patch + 1))"
fi
BUILD_DIR="dist"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

VALID_TARGETS=("all" "firefox" "firefox-unlisted" "firefox-dev" "chrome")
if [[ ! " ${VALID_TARGETS[@]} " =~ " $TARGET " ]]; then
    echo -e "${RED}Onbekend target: $TARGET${NC}"
    echo "Gebruik: ./build.sh [all|firefox|firefox-unlisted|firefox-dev|chrome]"
    exit 1
fi

echo -e "${YELLOW}╔════════════════════════════════════════╗${NC}"
echo -e "${YELLOW}║  Promedico ASP Helper Build Tool       ║${NC}"
echo -e "${YELLOW}╚════════════════════════════════════════╝${NC}"
echo ""

# ─── Hulpfunctie: kopieer gedeelde bestanden naar output-map ──────────────────
copy_shared() {
    local OUT=$1
    rm -rf "$OUT"
    mkdir -p "$OUT/scripts" "$OUT/icons" "$OUT/tarieven"

    cp shared/config.js        "$OUT/"
    cp shared/popup.html       "$OUT/"
    cp shared/popup.js         "$OUT/"
    cp shared/zorgdomein-instellingen.js "$OUT/" 
    cp shared/onboarding.html  "$OUT/"
    cp shared/onboarding.js    "$OUT/"
    cp shared/background.js    "$OUT/"
    cp shared/zorgdomein-menu-data.js "$OUT/"
    cp shared/content.js       "$OUT/"
    cp shared/storage-bridge-client.js "$OUT/"
    cp shared/icons/*          "$OUT/icons/"
    cp scripts/*.js            "$OUT/scripts/"
    cp tarieven/*.json         "$OUT/tarieven/"
}

# ─── Hulpfunctie: kopieer browser-specifieke bestanden ────────────────────────
copy_browser_files() {
    local BROWSER_DIR=$1
    local OUT=$2

    cp "$BROWSER_DIR/manifest.json"  "$OUT/"
}

# ─── Hulpfunctie: controleer dat elk bestand uit de manifest in de build zit ───
# De stores weigeren een pakket met een verwijzing naar een ontbrekend bestand;
# dat willen we bij het bouwen al weten, niet pas bij het uploaden.
check_manifest_refs() {
    local OUT=$1
    python3 - "$OUT" << 'PYEOF'
import json, sys
from pathlib import Path
out = Path(sys.argv[1])
m = json.load(open(out / 'manifest.json'))
refs = list(m.get('icons', {}).values())
bg = m.get('background', {})
refs += [bg[k] for k in ('service_worker', 'page') if k in bg] + bg.get('scripts', [])
for key in ('action', 'browser_action'):
    a = m.get(key, {})
    if 'default_popup' in a: refs.append(a['default_popup'])
    icon = a.get('default_icon')
    refs += list(icon.values()) if isinstance(icon, dict) else ([icon] if icon else [])
if 'page' in m.get('options_ui', {}): refs.append(m['options_ui']['page'])
for cs in m.get('content_scripts', []):
    refs += cs.get('js', []) + cs.get('css', [])
for war in m.get('web_accessible_resources', []):
    refs += war['resources'] if isinstance(war, dict) else [war]
missing = sorted({r for r in refs if not any(out.glob(r))})
if missing:
    print('Manifest verwijst naar ontbrekende bestanden: ' + ', '.join(missing), file=sys.stderr)
    sys.exit(1)
PYEOF
}

# ─── TARGET: firefox (listed — handmatig uploaden op AMO) ─────────────────────
# Geen update_url — AMO regelt updates zelf voor listed extensies
# Extension ID: promedico-helper-dev@degrotedokter (historisch, zie kop)
build_firefox() {
    echo -e "${GREEN}► firefox${NC}  (listed — handmatig uploaden op AMO)"
    local OUT="$BUILD_DIR/firefox"
    copy_shared "$OUT"
    copy_browser_files "firefox" "$OUT"
    python3 - "$OUT/manifest.json" "${LISTED_VERSION:-}" << 'PYEOF'
import json, sys
path = sys.argv[1]
listed_ver = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
m = json.load(open(path))
m['browser_specific_settings']['gecko']['id'] = 'promedico-helper-dev@degrotedokter'
m['browser_specific_settings']['gecko'].pop('update_url', None)
if listed_ver:
    m['version'] = listed_ver
json.dump(m, open(path, 'w'), indent=2, ensure_ascii=False)
PYEOF
    check_manifest_refs "$OUT"
    local ZIP="$BUILD_DIR/firefox.zip"
    rm -f "$ZIP"
    (cd "$OUT" && zip -r "$SCRIPT_DIR/$ZIP" . -x "*.DS_Store" > /dev/null)
    echo -e "  ${GREEN}✓${NC} $OUT/"
    echo -e "  ${GREEN}✓${NC} $ZIP  ← upload op addons.mozilla.org"
}

# ─── TARGET: firefox-unlisted (voor testpc, AMO signing, auto-updates) ────────
# - Zelfde extension ID als listed (zie kop); draait dus niet naast de listed versie
# - update_url → updates.json op GitHub zodat testpc automatisch update
# - Naam krijgt [DEV] zodat je hem herkent
# Extension ID: promedico-helper-dev@degrotedokter
build_firefox_unlisted() {
    echo -e "${BLUE}► firefox-unlisted${NC}  (unlisted — voor testpc, met auto-updates)"
    local OUT="$BUILD_DIR/firefox-unlisted"
    copy_shared "$OUT"
    copy_browser_files "firefox" "$OUT"
    python3 - "$OUT/manifest.json" "${VERSION:-}" << 'PYEOF'
import json, sys
path = sys.argv[1]
unlisted_ver = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
m = json.load(open(path))
m['name'] = m['name'] + ' [DEV]'
m['browser_specific_settings']['gecko']['id'] = 'promedico-helper-dev@degrotedokter'
m['browser_specific_settings']['gecko']['update_url'] = \
    'https://raw.githubusercontent.com/Sthroos/Huisarts-scripts/main/Promedico-ASP/firefox/updates.json'
# Unlisted krijgt het meegegeven versienummer (bijv. 1.9.3)
if unlisted_ver:
    m['version'] = unlisted_ver
json.dump(m, open(path, 'w'), indent=2, ensure_ascii=False)
PYEOF
    check_manifest_refs "$OUT"
    echo -e "  ${GREEN}✓${NC} $OUT/  (unlisted versie: ${VERSION:-ongewijzigd}, listed: ${LISTED_VERSION:-ongewijzigd})"
}

# ─── TARGET: firefox-dev (lokaal, ongezind) ───────────────────────────────────
# - Geen signing nodig, gewoon slepen naar Firefox Developer Edition
# - Zelfde DEV extension ID zodat hij de unlisted versie vervangt als die er al is
build_firefox_dev() {
    echo -e "${BLUE}► firefox-dev${NC}  (debug — lokaal slepen, ongezind)"
    local OUT="$BUILD_DIR/firefox-dev"
    copy_shared "$OUT"
    copy_browser_files "firefox" "$OUT"
    python3 - "$OUT/manifest.json" << 'PYEOF'
import json, sys
path = sys.argv[1]
m = json.load(open(path))
m['name'] = m['name'] + ' [DEV]'
m['browser_specific_settings']['gecko']['id'] = 'promedico-helper-dev@degrotedokter'
m['browser_specific_settings']['gecko'].pop('update_url', None)
json.dump(m, open(path, 'w'), indent=2, ensure_ascii=False)
PYEOF
    check_manifest_refs "$OUT"
    local ZIP="$BUILD_DIR/firefox-dev.zip"
    rm -f "$ZIP"
    (cd "$OUT" && zip -r "$SCRIPT_DIR/$ZIP" . -x "*.DS_Store" > /dev/null)
    echo -e "  ${GREEN}✓${NC} $OUT/"
    echo -e "  ${GREEN}✓${NC} $ZIP  ← sleep naar Firefox Developer Edition"
}

# ─── TARGET: chrome ────────────────────────────────────────────────────────────
build_chrome() {
    echo -e "${GREEN}► chrome${NC}  (stabiel — voor Chrome Web Store + Edge)"
    local OUT="$BUILD_DIR/chrome"
    copy_shared "$OUT"
    copy_browser_files "chrome" "$OUT"
    check_manifest_refs "$OUT"
    # Altijd vers aanmaken: zip -r op een bestaand archief laat verwijderde bestanden staan.
    local ZIP="Promedico-Helper-Chrome.zip"
    rm -f "$ZIP"
    (cd "$OUT" && zip -r "$SCRIPT_DIR/$ZIP" . -x "*.DS_Store" > /dev/null)
    echo -e "  ${GREEN}✓${NC} $OUT/"
    echo -e "  ${GREEN}✓${NC} $ZIP  ← Chrome Web Store + Edge"
}

# ─── Build uitvoeren ──────────────────────────────────────────────────────────
mkdir -p "$BUILD_DIR"

case "$TARGET" in
    firefox)          build_firefox ;;
    firefox-unlisted) build_firefox_unlisted ;;
    firefox-dev)      build_firefox_dev ;;
    chrome)           build_chrome ;;
    all)
        build_firefox
        build_firefox_unlisted
        build_firefox_dev
        build_chrome
        ;;
esac

echo ""
echo -e "${GREEN}✓ Build klaar!${NC}"
echo ""
[[ "$TARGET" == "all" || "$TARGET" == "firefox"          ]] && echo -e "  ${GREEN}Firefox listed:${NC}    dist/firefox.zip          → upload op addons.mozilla.org" || true
[[ "$TARGET" == "all" || "$TARGET" == "firefox-unlisted" ]] && echo -e "  ${BLUE}Firefox unlisted:${NC}  dist/firefox-unlisted/    → release.sh signeert dit (AMO unlisted)" || true
[[ "$TARGET" == "all" || "$TARGET" == "firefox-dev"      ]] && echo -e "  ${BLUE}Firefox dev:${NC}       dist/firefox-dev.zip      → sleep naar Firefox Developer Edition" || true
[[ "$TARGET" == "all" || "$TARGET" == "chrome"           ]] && echo -e "  ${GREEN}Chrome/Edge:${NC}       Promedico-Helper-Chrome.zip → Chrome Web Store + Edge" || true
echo ""
exit 0
