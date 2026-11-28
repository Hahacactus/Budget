---
title: "La tastiera dell'iPhone la gestisce la pagina: WebKit non deve spostare la vista per mostrare il campo"
author: Hahacactus
date: 2026-11-13
branch: main
cost: { minutes: 62, tokens: 1025873 }
id: l-b10739e5
scope: repo
status: active
src: agent
touches:
  - ios/App/App/MainViewController.swift
  - src/components/native/keyboard-sync.tsx
  - CLAUDE.md
---

## Decided
Sull'iPhone la tastiera la gestisce la pagina, non WebKit. Il nativo toglie al WebView gli avvisi della tastiera (WillShow, WillHide, WillChangeFrame, DidChangeFrame) e il suo «mostra il campo attivo». Poi passa altezza e durata alla pagina prima dell'animazione. La finestra del movimento non si accorcia fino alla tastiera, che è di vetro: continua dietro. Il campo attivo lo porta in vista solo la pagina, con uno scorrimento a mano lungo quanto la tastiera.

## Tried and ruled out
- Accorciare la finestra fino a visualViewport: si tagliava di netto sopra la tastiera trasparente, con la pagina visibile sotto.
- Togliere anche gli avvisi DidShow/DidHide: lo scatto restava.
- Niente spazio in fondo alla pagina sotto le finestre, oppure pagina bloccata con position fixed: WebKit spostava la vista lo stesso, anche oltre la fine della pagina.
- Lo scorrimento `behavior: smooth` dentro la finestra: nel WebView partiva fino a 2 s dopo.

## Watch out
Lo scatto col lampo veniva da `_zoomToRevealFocusedElement` (RevealFocusedElementDeferrer, fatto partire dal primo aggiornamento dell'editor, non dalla tastiera). Muove la vista nel processo dell'interfaccia, e per un istante gli elementi fissi restano indietro. Trovato con lldb sul processo dell'app (breakpoint regex su RevealFocusedElement|zoomToFocusRect). Al processo WebContent del simulatore non ci si aggancia.

In the code: ios/App/App/MainViewController.swift (takeOverKeyboard, override), src/components/native/keyboard-sync.tsx (fitDialog, reveal, glide).
