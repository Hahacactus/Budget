"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 text-center rounded-xl text-sm font-medium transition-[transform,background-color,box-shadow,color] duration-200 ease-spring-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-soft hover:shadow-soft-lg hover:bg-primary/95",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline:
          "border border-border bg-card hover:bg-accent hover:text-accent-foreground",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-soft",
        income:
          "bg-income text-white shadow-soft hover:bg-income/90 hover:shadow-soft-lg",
        expense:
          "bg-expense text-white shadow-soft hover:bg-expense/90 hover:shadow-soft-lg",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // Altezza MINIMA e testo che può andare a capo: su un telefono
        // stretto, o col testo di sistema grande, un'etichetta lunga su una
        // riga sola allargava la pagina (Impostazioni › Account). Dove c'è
        // posto non cambia niente.
        default: "min-h-10 px-4 py-2",
        sm: "min-h-8 px-3 py-1.5 text-xs",
        lg: "min-h-12 px-6 py-2.5 text-base",
        xl: "min-h-14 px-7 py-3 text-base font-semibold",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

// Azioni sulle righe delle liste (movimenti, categorie, fornitori): SEMPRE
// visibili. Comparivano solo al passaggio del mouse, che col dito non esiste, e
// i tester non le trovavano. A riposo al 70%; al tocco o al passaggio sulla riga
// (che deve avere la classe `group`) piene e col tratto più spesso. Bottoni da
// 36 px (`h-9 w-9`): più grandi sono più facili da vedere e da prendere.
const rowActionsClass =
  "flex items-center gap-1.5 opacity-70 transition-opacity group-hover:opacity-100 group-active:opacity-100 group-focus-within:opacity-100";
const rowActionIconClass =
  "h-4 w-4 group-hover:stroke-[2.5] group-active:stroke-[2.5]";

export { Button, buttonVariants, rowActionsClass, rowActionIconClass };
