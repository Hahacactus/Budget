# Regole R8 di BudgetBase. Quelle dei plugin Capacitor (classi che estendono
# Plugin, metodi @PluginMethod) arrivano già dalla libreria di Capacitor.

# Metodi chiamati dal JavaScript della pagina (androidBridge di Capacitor,
# BBTextScale di TextScalePlugin): il WebView li cerca per nome, quindi il nome
# non va toccato.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# I nostri plugin locali, interi: li registra MainActivity e il bridge li legge
# per riflessione (annotazioni, nomi dei metodi).
-keep class app.budgetbase.** { *; }

# Righe dei crash leggibili nella Play Console (la mappa sta nell'.aab).
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile
