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

eq("order", TOUR_STEPS.map((s) => s.id), ["accounts", "categories", "vendors", "transaction"]);

eq("initial completed", initialStepId({ completed: true, step: null }), null);
eq("initial empty", initialStepId({ completed: false, step: null }), "accounts");
eq("initial resume", initialStepId({ completed: false, step: "transaction" }), "transaction");
eq("initial junk", initialStepId({ completed: false, step: "bogus" }), "accounts");

eq("next accounts", nextStepId("accounts"), "categories");
eq("next categories", nextStepId("categories"), "vendors");
eq("next vendors", nextStepId("vendors"), "transaction");
eq("next transaction (end)", nextStepId("transaction"), null);
// Il passo scansione e il passo notifiche sono usciti dal tutorial (scelta
// dell'utente, 4 novembre 2026): il permesso per le notifiche si chiede alla
// FINE del tutorial, da tour-provider.tsx.

eq("stepById route", stepById("transaction").route, "/transactions");

if (failures) {
  console.error(`\n${failures} test falliti`);
  process.exit(1);
}
console.log("\nTutti i test passati");
