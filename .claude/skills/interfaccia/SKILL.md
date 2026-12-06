---
name: interfaccia
description: Trappole già pagate dell'interfaccia di BudgetBase — finestre e tastiera nel WebView, tocco contro mouse, safe area e orizzontale, testo di sistema grande, liste strette e importi, bottoni delle righe, colori, tutorial, benvenuto. Usala prima di modificare componenti, layout o interazioni.
---

# Interfaccia

## Finestre, tastiera, tocco

- 🔴 **Mai `window.confirm` / `window.prompt`** (nel WebView escono con «Ok» e
  «Cancel» in inglese): `askConfirm` / `askText` di `ui/confirm.tsx`.
- 🔴 **Creazione al volo («+») e lente = una FINESTRA figlia**, mai un popover
  dentro il dialog del movimento (il `transform` del `DialogContent` fa da
  contenitore ai `fixed` e l'`overflow` li taglia). Al tocco la lente sta in
  alto; `autoFocus` solo con `!isCoarsePointer()`; voci da 44 px.
- 🔴 **Tastiera sull'iPhone: la gestisce la pagina, non WebKit**
  (13 novembre). Il nativo (`MainViewController.takeOverKeyboard`) toglie al
  WebView gli avvisi della tastiera e `_zoomToRevealFocusedElement`, e passa
  altezza e durata a `KeyboardSync` PRIMA dell'animazione. 🔴 **La finestra
  non si accorcia fino alla tastiera** (la tastiera è di vetro: si vedeva la
  pagina sotto): continua dietro; se è bassa sale (`--kb-lift`), se è alta
  prende spazio in fondo. Il campo attivo lo porta in vista solo `reveal`,
  con uno scorrimento a mano lungo quanto la tastiera (lo `smooth` di WebKit
  partiva fino a 2 s dopo). `--kb` dà spazio in fondo alla pagina. Altrove
  (browser, Android) l'altezza viene da `visualViewport`. Mai
  `@capacitor/keyboard` col resize nativo.
- 🔴 **Toccare un toast non chiude un dialog**: `onInteractOutside` lascia
  passare `[data-toaster]` e i popper di Radix.
- 🔴 **Hover e clic sullo stesso stato non convivono sul touch** (iOS manda
  `mouseenter` prima del `click`): due stati separati.
- 🔴 `hover:` vale solo con mouse o trackpad (`hoverOnlyWhenSupported`): al
  tocco iOS lasciava acceso l'ultimo elemento toccato. Niente che si veda solo
  con `group-hover`.
- **Toast**: si tolgono trascinandoli verso il bordo vicino (`translate`, non
  `transform`: lo usa l'animazione d'entrata); 3 s, errori 4,2 s, con azione 5 s.
- Un popover di Radix insegue la pagina in JavaScript e al tocco va a scatti, e
  `modal` blocca la pagina (scartato dall'utente: vuole poter scorrere). Il menu
  dei gruppi sta quindi nella pagina, `absolute`, e si chiude su `pointerup`
  (`group-switcher.tsx`).
- **Al tocco il «⋯» delle righe si apre al RILASCIO** (`ui/row-menu.tsx`,
  `modal={false}`).
- **Mai un `<form>` dentro un `<form>`**, anche attraverso un portale.
- **Radix Select controllato** con un value non ancora presente emette
  `onValueChange("")`: guardia `if (!val) return`.
- 🔴 `useSearchParams` vuole un confine `Suspense` (sennò `build:native` fallisce).
- Un percorso solo POST non si raggiunge con un link (Safari scarica la risposta
  vuota): serve un `<form method="post">`.

## Spazio: safe area, orizzontale, testo grande

- Gli overlay fissi sommano `env(safe-area-inset-*)` (WebView `viewport-fit:
  cover`). 🔴 **Mai presumere sinistra = destra.**
- In orizzontale un telefono supera `md:` e prende la barra laterale con i nomi.
  🔴 **Menu e pagina scorrono separati**: barra `fixed` con `top`/`bottom` a 0
  e scroll suo, l'`aside` resta solo come spazio; la pagina scorre sulla
  finestra. Non `sticky` + `h-dvh`: sul Mac (app per iPad) `dvh` supera la
  finestra e in fondo alla pagina la barra saliva.
- ⚠️ Un elemento `sticky` nella pagina sta **sotto l'header** sul telefono:
  `top-[calc(env(safe-area-inset-top)+4.5rem)] md:top-[calc(env(safe-area-inset-top)+0.5rem)]`,
  sfondo quasi opaco.
- 🔴 Un pannello nascosto oltre il bordo DESTRO allarga la pagina: contenitore
  fisso con `overflow-hidden`.
- **Testo di sistema**: la pagina si ingrandisce intera (scala 0,88–1,35 nel meta
  viewport, `lib/text-scale.ts`), quindi **ogni schermata deve reggere 246 px**
  (skill `prove-browser`). `ui/button.tsx` ha `min-h` e testo che va a capo.
- Tailwind: niente valori arbitrari con una virgola dentro (stile inline); il
  variant `max-[340px]:` non funziona (config degli schermi a oggetti): si usa
  `[@media(max-width:340px)]:`.

## Liste e nomi

- **Un importo formattato è UNA parola sola**: accanto a un numero corto `flex`,
  `shrink-0` sul corto, `min-w-0` sull'importo, mai `grid-cols-2`;
  `break-words` come ultima rete. Emerge sull'iPad a 1024 pt.
- **Un nome (categoria, fornitore, conto) va su due righe, non troncato**:
  `line-clamp-2 [overflow-wrap:anywhere]` (`line-clamp-1` dove ci sta una riga
  sola), con `min-w-0` nel flex. 🔴 `truncate` in una riga flex fissa la
  larghezza minima della riga al nome intero, **anche con `min-w-0`**: la scheda
  si allargava e la pagina scorreva di lato (Home, Report, 22 novembre).
  `break-words` non basta: solo `anywhere` abbassa la larghezza minima. Nel
  layout non c'è nessun `overflow-x` di rete.
- Categoria con padre: padre e categoria sulla stessa riga se ci stanno,
  altrimenti la categoria va a capo e prende la riga intera (`flex-wrap`).
- Le tendine (`ui/select.tsx`) vanno a capo e non superano lo spazio
  disponibile (`--radix-select-content-available-*`).
- 🔴 **La finestra del movimento si chiude solo con ✕, «Annulla» o salvando**
  (`onInteractOutside` → `preventDefault`): un tocco fuori la chiudeva e si
  perdeva tutto, una volta su venti scegliendo categoria o fornitore. Sul
  computer è larga `md:max-w-2xl`, **fissa**: mai una larghezza o un testo che
  cambiano secondo il nome, sennò ogni movimento si apre di una misura sua.
  🔴 Dopo ogni modifica: `node scripts/test-tx-dialog.mjs` (dopo
  `build:native`). Nella 1.1 un nome lungo allargava la riga, il «+» usciva
  a destra e al tocco la finestra scorreva di lato (`overflow-x-hidden` non
  impedisce lo scorrimento verso un elemento col focus).
- In una lista stretta niente colonne a larghezza fissa; griglie con
  `minmax(0,1fr)`.
- **Movimenti**: modifica ed elimina sempre visibili, 70% a riposo, pieni al
  tocco, 36 px (`rowActionsClass`); la riga deve avere `group`.
- **Categorie e Fornitori**: un solo «⋯», nome su due righe, conteggio in grigio
  sotto; un padre ha il bottone scritto «Mostra N sotto-categorie».
- «Vedi i movimenti» porta a `/transactions?vendor=<id>` / `?category=<id>` e il
  filtro **sostituisce** gli altri.

## Stile e comportamento

- 🔴 **Un'affordance che si può scambiare per decorazione non è
  un'affordance**: frecce vere sulle linguette dei Report (scorrimento calcolato a
  mano: `scrollIntoView` su iOS sposta anche gli antenati), chip dei filtri
  colorati.
- Colori: mai `color ?? "currentColor"` (in scuro diventa bianco):
  `pickColor(id, color ?? undefined)`. Colore del conto (`deriveAccountTheme`):
  contrasto con luminanza WCAG, si sposta la luminosità **mai la tinta**.
- Il sito pubblico ha colori espliciti: ogni classe col suo `dark:`. La home
  (rifatta l'8 novembre: l'utente la trovava piena di scritte) è a blocchi di
  colore, **una frase e una cosa da guardare o toccare per sezione**: iPhone in
  CSS (`landing/iphone.tsx`), prova del budget, scontrino, Instagram. Scartati aloni
  sfumati, grana, schede con icone e parola in corsivo colorato («fatto con
  l'AI»). Le schermate sono vere (account demo) in `public/site/`, tolte dalle
  app da `build-native.mjs`. Il bottone App Store è il file ufficiale di Apple
  (`public/site/app-store-*.svg`): non si ridisegna.
- Le icone dicono cosa la cosa È: niente stelline decorative.
- **Avvio senza logo** (scelta dell'utente, 1° ottobre: il logo si vedeva per
  un istante ed era brutto): `LaunchScreen.storyboard` solo col colore di
  sistema. Non rimetterlo.
- 🔴 **Ciò che carica si mostra con la sagoma della pagina che arriva**, mai
  una scritta «caricamento», una rotellina o una sagoma generica (4 dicembre:
  «uguali alla pagina che deve venire, non cose a caso»). Una per pagina in
  `layout/page-skeleton.tsx`: `AppShellSkeleton` nell'`AuthGate` (sta
  nell'HTML pre-renderizzato, si disegna prima del JavaScript), `PageSkeleton`
  nel `KeysLockedGate` finché lo store non è `ready` e per i dati di un'altra
  persona. Chi cambia molto una pagina aggiorna la sua sagoma; si confronta
  con la pagina vera (skill `prove-browser`, JavaScript spento = la sagoma).
  🔴 Le sagome compaiono **solo dopo 400 ms dall'apertura** (`.skeleton` e
  `.skeleton-delayed` in `globals.css`, `fv-sk-now` messo da `AuthGate`):
  un avvio rapido va dallo sfondo alla pagina senza sagome che scattano.
  Un riquadro di sagoma nuovo prende `skeleton-delayed`.
- `usePathname()` nell'app chiude con la barra (`/transactions/`): si
  confronta con `routePath(pathname)`.
- **Benvenuto** (`onboarding/welcome-screen.tsx`): una frase grande su cos'è
  l'app, due frasi, il bottone. Scartati carosello con aloni («fatto con l'AI») e
  grafici da capire. 🔴 Il bottone principale resta visibile senza scorrere a
  ogni misura, testo grande compreso.
- **Tutorial** (`coach-mark.tsx`): bersaglio misurato TAGLIATO dai contenitori
  che scorrono (`visibleRect`); `quiet` per il «Salva» in fondo al movimento.
  L'esempio si scrive dal setter nativo + evento `input` sui campi
  `data-tour="fill-name"`, il bottone è `data-tour="dialog-create"`; i menu
  a tendina del movimento arrivano con l'evento `TOUR_TX_DEMO`.
- **Sul Mac (app per iPad) un campo col cursore fa comparire la barra della
  tastiera**: la pagina si alza e il clic che toglie il cursore va perso.
  Barra tolta in `MainViewController` (solo Mac); bottoni accanto a un campo
  (✕, voci della lente) con `onMouseDown={e => e.preventDefault()}`.
  🔴 Sul Mac WebKit riceveva anche gli avvisi della tastiera dell'iPad e
  `visualViewport` scendeva a metà schermo: la finestra del movimento finiva
  schiacciata in alto (6 dicembre). Sul Mac WebKit non ascolta la tastiera
  (`detachWebKitFromKeyboard`) e `KeyboardSync` non legge `visualViewport`.
  🔴 Il moto lo scrive un ciclo rAF sugli elementi (`transform`), **mai
  transizioni CSS né `setState` a ogni fotogramma**: ripartivano sessanta volte
  al secondo e il riquadro andava a scatti. Salto = viaggio con partenza e
  arrivo dolci verso il bersaglio vivo; moto continuo (scorrimento) = seguito
  subito; fra due passi riparte dall'ultima posizione (`last`).
  L'aria-label «Menu di navigazione» del drawer non si traduce senza aggiornare
  il filtro in `tour-provider.tsx`.
- 🔴 **I flag dell'onboarding sono per utente** (chiave con l'ultimo uid noto
  `fv.lastuid`; in modalità locale la chiave è `local`).
- Duo e barra di sistema a destra: `navSideFor` in `lib/nav-side.ts`, variante
  `nav-r:`; le finestre si centrano fra le safe area laterali.
