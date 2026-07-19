"use client";

// =============================================================================
// tutorial-setting.tsx — Card Impostazioni: rivedi il tutorial / reimposta tip.
// =============================================================================

import * as React from "react";
import { GraduationCap, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTour } from "@/components/onboarding/tour-provider";
import { resetTips, resetNavVisited, resetInvTour } from "@/lib/onboarding/flags";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";

export function TutorialSetting() {
  const t = useT();
  const { startTour } = useTour();
  const toast = useToast();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <GraduationCap className="h-4 w-4" /> {t("onboarding.settings.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t("onboarding.settings.desc")}
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => {
              // Riparte il tour principale E azzera il tour Investimenti: alla
              // prossima visita di /investments riparte anche lui (richiesta
              // esplicita: il reset del tutorial reimposta anche questo).
              void resetInvTour();
              startTour();
            }}
          >
            <GraduationCap className="h-4 w-4" />{" "}
            {t("onboarding.settings.replayTour")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void resetTips();
              void resetNavVisited();
              window.dispatchEvent(new Event("ivault:nav-reset"));
              toast.success(t("onboarding.settings.tipsReset"));
            }}
          >
            <RotateCcw className="h-4 w-4" /> {t("onboarding.settings.resetTips")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
