#!/bin/sh
# =============================================================================
# cambi-del-turno.sh <nome> — cosa è cambiato nel repo dall'ultimo controllo.
# =============================================================================
# Lo usano gli hook di fine turno (.claude/settings.json): ognuno ha il suo
# <nome> e quindi il suo punto di partenza in .claude/hooks/state/ (ignorato da
# git). Stampa «INVARIATO» se da allora non è cambiato niente, sennò il
# riferimento, i commit nuovi e i file toccati, e segna il punto di arrivo:
# un blocco dell'hook non fa ricontrollare le stesse modifiche (niente giri).
# =============================================================================
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || { echo INVARIATO; exit 0; }
name=${1:-generale}
dir=.claude/hooks/state
mkdir -p "$dir"

head=$(git rev-parse HEAD)
untracked=$(git ls-files --others --exclude-standard | grep -v "^$dir/" | sort)
fp="$head $( { git diff HEAD; printf '%s\n' "$untracked"; } | shasum | cut -c1-16)"

prev=$(cat "$dir/$name" 2>/dev/null)
if [ "$prev" = "$fp" ]; then echo INVARIATO; exit 0; fi

ref=${prev%% *}
git cat-file -e "$ref^{commit}" 2>/dev/null || ref=$head
touch "$dir/$name.untracked"
printf '%s\n' "$untracked" > "$dir/$name.untracked.new"

echo "RIFERIMENTO: $ref (confronta con: git diff $ref -- <file>)"
echo "## Commit nuovi"
git log --format='%h %s' "$ref..HEAD"
echo "## File toccati"
{
  git diff --name-only "$ref"
  # solo i file non tracciati comparsi da allora, non quelli che ci sono sempre
  comm -13 "$dir/$name.untracked" "$dir/$name.untracked.new"
} | grep -v '^$' | sort -u

echo "$fp" > "$dir/$name"
mv "$dir/$name.untracked.new" "$dir/$name.untracked"
