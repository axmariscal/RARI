import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { AccountSheet } from "@/components/athlete/AccountSheet";
import { AthleteTraining } from "@/components/athlete/AthleteTraining";
import { useAppData } from "@/lib/AppContext";

export function AthleteHome() {
  const { athleteProfile, athleteWorkouts, accountRoles, setActiveRole, loading, error, signOut, updateAvatar, updateWorkoutCompletion } = useAppData();
  const [accountOpen, setAccountOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  if (!athleteProfile || loading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color="#701A50" /></View>;
  }

  const choosePhoto = async () => {
    setAccountError(null);
    setUploading(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) throw new Error("No photo was selected.");
      await updateAvatar(athleteProfile.id, asset.uri, asset.width, asset.height);
    } catch (caught) {
      setAccountError(caught instanceof Error ? caught.message : "Unable to update your photo.");
    } finally {
      setUploading(false);
    }
  };

  const runAccountAction = async (action: () => Promise<void>, fallback: string) => {
    setAccountError(null);
    try {
      await action();
    } catch (caught) {
      setAccountError(caught instanceof Error ? caught.message : fallback);
    }
  };

  return (
    <>
      <AthleteTraining
        athlete={athleteProfile}
        workouts={athleteWorkouts}
        error={error}
        onOpenAccount={() => { setAccountError(null); setAccountOpen(true); }}
        onUpdateCompletion={updateWorkoutCompletion}
      />
      <AccountSheet
        visible={accountOpen}
        athlete={athleteProfile}
        uploading={uploading}
        error={accountError}
        onClose={() => setAccountOpen(false)}
        onChoosePhoto={() => void choosePhoto()}
        onOpenCoachWorkspace={accountRoles.includes("coach")
          ? () => void runAccountAction(() => setActiveRole("coach"), "Unable to switch workspace.")
          : undefined}
        onSignOut={() => void runAccountAction(signOut, "Unable to sign out.")}
      />
    </>
  );
}
