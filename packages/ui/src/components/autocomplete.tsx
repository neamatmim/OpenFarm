"use client";

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import { cn } from "@OpenFarm/ui/lib/utils";

/** A text box with suggestions to choose from as it is typed: Base UI's Autocomplete, dressed as the Select is. */
const Autocomplete = AutocompletePrimitive.Root;

/** The box, drawn as every other field is. */
function AutocompleteInput({
  className,
  ...props
}: AutocompletePrimitive.Input.Props) {
  return (
    <AutocompletePrimitive.Input
      data-slot="autocomplete-input"
      className={cn(
        "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring disabled:bg-input/20 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/12 dark:disabled:bg-input/32 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 bg-card h-11 w-full min-w-0 rounded-md border px-3 py-1.5 text-base transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-1 md:h-9 md:text-sm",
        className
      )}
      {...props}
    />
  );
}

/** The suggestions, under the box and as wide as it. */
function AutocompleteContent({
  className,
  children,
  sideOffset = 4,
  ...props
}: AutocompletePrimitive.Popup.Props &
  Pick<AutocompletePrimitive.Positioner.Props, "sideOffset">) {
  return (
    <AutocompletePrimitive.Portal>
      <AutocompletePrimitive.Positioner
        align="start"
        className="isolate z-50"
        sideOffset={sideOffset}
      >
        <AutocompletePrimitive.Popup
          data-slot="autocomplete-content"
          className={cn(
            "bg-popover text-popover-foreground ring-foreground/10 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 relative isolate z-50 max-h-[min(var(--available-height),20rem)] w-(--anchor-width) min-w-80 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-lg ring-1 duration-100",
            className
          )}
          {...props}
        >
          {children}
        </AutocompletePrimitive.Popup>
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  );
}

const AutocompleteList = AutocompletePrimitive.List;

/** One suggestion in the list, highlighted as the arrows or the pointer reach it; shared with the Combobox's. */
export const SUGGESTION =
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground relative flex w-full cursor-default flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50";

function AutocompleteItem({
  className,
  ...props
}: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      data-slot="autocomplete-item"
      className={cn(SUGGESTION, className)}
      {...props}
    />
  );
}

export {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
};
