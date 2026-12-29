import { View, Text } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { CoachSchedule } from "@/components/schedule/CoachSchedule";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAppData } from "@/lib/AppContext";

export function AthleteScheduleScreen({ backTo }: { backTo: Href }) {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const { athletes } = useAppData();
  const athlete = athletes.find((item) => item.id === id);
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(backTo);
  };

  if (!athlete) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="mb-5 text-xl font-bold text-ink">Athlete not found</Text>
        <PrimaryButton label="Go back" onPress={goBack} />
      </View>
    );
  }
  return <CoachSchedule key={`${athlete.id}-${date}`} athlete={athlete} initialDate={date} onBack={goBack} />;
}
