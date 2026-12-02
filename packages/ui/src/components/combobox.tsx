"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { cn } from "@OpenFarm/ui/lib/utils";

import {
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteList,
  SUGGESTION,
} from "./autocomplete";

/**
 * A choice from a list, searched by typing: Base UI's Combobox, which holds one of its items or nothing — never words
 * typed that name nobody, as the Autocomplete may. Its box and list are the Autocomplete's: the same parts underneath.
 */
const Combobox = ComboboxPrimitive.Root;

const ComboboxInput = AutocompleteInput;

const ComboboxContent = AutocompleteContent;

const ComboboxList = AutocompleteList;

function ComboboxItem({ className, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(SUGGESTION, className)}
      {...props}
    />
  );
}

/** What the list says when nothing matches what was typed. */
function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn(
        "text-muted-foreground px-2 py-1.5 text-sm empty:hidden",
        className
      )}
      {...props}
    />
  );
}

export {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
};
