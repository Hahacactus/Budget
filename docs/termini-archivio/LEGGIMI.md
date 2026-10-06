# Archivio dei Termini

Il testo di ogni versione accettata (`TERMS_VERSION` in
`src/components/legal/legal-meta.ts`), com'era pubblicato, con l'impronta
SHA-256 in `SHA256SUMS`. Una riga di `terms_acceptances` (o l'accettazione
salvata sul dispositivo) rimanda a una di queste versioni.

- **Non si modificano**: una versione nuova è un file nuovo.
- Si generano dal sito costruito, prima del push che cambia la versione:
  `npm run build:site`, poi
  `python3 scripts/legal-txt.py .site-out/it/termini.html docs/termini-archivio/<versione>-it.txt`
  (e `en`), poi `shasum -a 256 <versione>-*.txt >> SHA256SUMS`.
- Le versioni precedenti al 6 ottobre 2026 (2026-10-03) stanno nella storia di
  git: `git log -p -- src/components/legal/terms-body.tsx`.
