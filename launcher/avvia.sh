#!/bin/sh
# EVE Explorer per Linux e macOS: installa, aggiorna e avvia. Basta questo file.
# Crea la cartella EVE-Explorer qui accanto; per disinstallare, cancellala.
REPO="FraxxDev/eve-explorer"
RAW="${EVE_RAW:-https://raw.githubusercontent.com}"
export EVE_BRANCH="${EVE_BRANCH:-stable}"

here=$(cd "$(dirname "$0")" && pwd) || exit 1
app="$here/EVE-Explorer"
mkdir -p "$app" || exit 1

# uv gestisce Python, venv e dipendenze. Se manca, resta tutto dentro la cartella dell'app.
if command -v uv >/dev/null 2>&1; then
  uv=uv
else
  uv="$app/.uv/uv"
  export UV_CACHE_DIR="$app/.uv/cache" UV_PYTHON_INSTALL_DIR="$app/.uv/python"
  if [ ! -x "$uv" ]; then
    echo "Installo uv... / Installing uv..."
    curl -LsSf https://astral.sh/uv/install.sh | UV_UNMANAGED_INSTALL="$app/.uv" sh
    [ -x "$uv" ] || { echo "Non riesco a installare uv: controlla la connessione. / Could not install uv: check your connection."; exit 1; }
  fi
fi

if [ -f "$app/launcher/update.py" ]; then
  "$uv" run --quiet --project "$app" --frozen python "$app/launcher/update.py" "$app"
else
  # curl riconosce gli errori del server e riprova; uv eseguirebbe anche una pagina di errore.
  curl -fsSL --retry 5 -o "$app/install.py" "$RAW/$REPO/$EVE_BRANCH/launcher/update.py" ||
    { echo "GitHub non risponde: riprova tra poco. / GitHub is not responding: try again shortly."; exit 1; }
  "$uv" run --quiet --no-project "$app/install.py" "$app" || exit 1
  rm -f "$app/install.py"
fi
exec "$uv" run --quiet --project "$app" --frozen python "$app/launcher/server.py" "$@"
