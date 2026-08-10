// scripts/test-onboarding-steps.ts — fixture pura per il modello del tour.
// Eseguibile con Node 25 (type-stripping nativo).
import {
  TOUR_STEPS,
  initialStepId,
  nextStepId,
  stepById,
} from "../src/lib/onboarding/steps.ts";

let failures = 0;
function eq(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failures++;
    console.error(`FAIL ${label}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

eq("order", TOUR_STEPS.map((s) => s.id), ["accounts", "categories", "vendors", "transaction", "scan", "notifications"]);

eq("initial completed", initialStepId({ completed: true, step: null }), null);
eq("initial empty", initialStepId({ completed: false, step: null }), "accounts");
eq("initial resume", initialStepId({ completed: false, step: "transaction" }), "transaction");
eq("initial junk", initialStepId({ completed: false, step: "bogus" }), "accounts");

eq("next accounts", nextStepId("accounts"), "categories");
eq("next categories", nextStepId("categories"), "vendors");
eq("next vendors", nextStepId("vendors"), "transaction");
eq("next transaction", nextStepId("transaction"), "scan");
eq("next scan", nextStepId("scan"), "notifications");
eq("next notifications (end)", nextStepId("notifications"), null);

// --- Il passo delle notifiche -----------------------------------------------
// ⚠️ DEVE restare ULTIMO. Su iOS il permesso si chiede una volta sola: chiederlo
// prima che l'utente abbia visto a cosa serve brucia quell'unico colpo, e un
// «Non consentire» non si ribalta piu' dall'app.
eq("le notifiche sono l'ultimo passo",
   TOUR_STEPS[TOUR_STEPS.length - 1].id, "notifications");
// ⚠️ `manual`: il passo NON deve avanzare da solo. Gli altri due modi
// (`dialogClose`, `leaveRoute`) lo chiuderebbero al primo movimento dell'utente,
// e la domanda sparirebbe senza essere stata posta.
eq("non avanza da solo", stepById("notifications").advance.on, "manual");
eq("porta nelle impostazioni", stepById("notifications").route, "/settings");
eq("punta alla card delle notifiche",
   stepById("notifications").target, "settings-notifications");

eq("stepById route", stepById("transaction").route, "/transactions");

if (failures) {
  console.error(`\n${failures} test falliti`);
  process.exit(1);
}
console.log("\nTutti i test passati");
