import { useRef } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";

interface Props {
  visible: boolean;
  weekLabel: string;
  monthLabel: string;
  onClose: () => void;
  onWeek: () => void;
  onMonth: () => void;
}

/** Asks how much to plan with a template. */
export function TemplateChoice({ visible, weekLabel, monthLabel, onClose, onWeek, onMonth }: Props) {
  // iOS can't open the next sheet until this one has finished closing.
  const next = useRef<(() => void) | null>(null);
  const openNext = () => {
    next.current?.();
    next.current = null;
  };
  const choose = (action: () => void) => {
    next.current = action;
    onClose();
    if (Platform.OS !== "ios") openNext();
  };
  const choices = [
    { title: "One week", detail: weekLabel, onPress: onWeek },
    { title: "A whole month", detail: monthLabel, onPress: onMonth }
  ];
  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Close" onDismiss={openNext}>
      <View className="px-6 pb-10 pt-6 md:p-8">
        <Text accessibilityRole="header" className="mb-4 text-2xl font-bold text-ink">Use a template</Text>
        {choices.map((choice) => (
          <Pressable key={choice.title} accessibilityRole="button" onPress={() => choose(choice.onPress)} className="mb-2 min-h-16 justify-center rounded-2xl border border-line-strong px-5 py-3 active:opacity-80">
            <Text className="text-base font-bold text-ink">{choice.title}</Text>
            <Text className="mt-0.5 text-sm text-muted">{choice.detail}</Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}
