import { Pressable, Text, View } from "react-native";

interface Props<T extends string | number> {
  options: { value: T; label: string }[];
  value: T | null;
  disabled?: boolean;
  onChange: (value: T) => void;
}

/** A small set of choices, one selected at a time. Wraps when it doesn't fit. */
export function ChoiceChips<T extends string | number>({ options, value, disabled = false, onChange }: Props<T>) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            onPress={() => onChange(option.value)}
            className={`h-11 min-w-11 items-center justify-center rounded-xl border px-4 active:opacity-80 ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-surface"}`}
          >
            <Text className={`text-sm font-semibold ${selected ? "text-accent" : "text-ink"}`}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
