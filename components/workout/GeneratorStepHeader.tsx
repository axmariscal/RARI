import { Text, View } from "react-native";

export type GeneratorStep = 1 | 2 | 3;

const steps = ["Mileage goal", "Structure", "Review"];

export function GeneratorStepHeader({ currentStep }: { currentStep: GeneratorStep }) {
  return (
    <View className="mt-6">
      <Text className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Step {currentStep} of 3</Text>
      <View className="flex-row items-center">
        {steps.map((label, index) => {
          const step = index + 1;
          const current = step === currentStep;
          const completed = step < currentStep;
          return (
            <View key={label} className="flex-1 flex-row items-center">
              <View className="flex-row items-center gap-2">
                <View className={`h-7 w-7 items-center justify-center rounded-full ${current || completed ? "bg-primary" : "bg-control"}`}>
                  <Text maxFontSizeMultiplier={1.3} className={`text-xs font-bold ${current || completed ? "text-white" : "text-muted"}`}>{completed ? "✓" : step}</Text>
                </View>
                <Text maxFontSizeMultiplier={1.3} className={`text-xs font-semibold ${current ? "text-accent" : "text-muted"}`}>{label}</Text>
              </View>
              {index < steps.length - 1 ? <View className="mx-2 h-px flex-1 bg-track" /> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
