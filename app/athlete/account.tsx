import { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { AccountScreen } from "@/components/account/AccountScreen";
import { GoalRaceCard } from "@/components/account/GoalRaceCard";
import { AthleteAvatar } from "@/components/roster/AthleteAvatar";
import { useAppData } from "@/lib/AppContext";
import { getErrorMessage } from "@/lib/errors";
import { useTeam } from "@/lib/TeamContext";

export default function AthleteAccount() {
  const { athleteProfile, demoMode, session, updateAvatar } = useAppData();
  const { races, saveRace } = useTeam();
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  if (!athleteProfile) return null;

  const choosePhoto = async () => {
    setPhotoError(null);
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
      setPhotoError(getErrorMessage(caught, "Unable to update your photo."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <AccountScreen
      name={athleteProfile.name}
      detail={demoMode ? "Demo mode. Changes stay on this device." : session?.user.email}
      avatar={<AthleteAvatar athlete={athleteProfile} className="h-16 w-16" textClassName="text-xl" />}
      switchDetail={demoMode ? "See what your coach sees" : "The athletes you coach"}
      photo={demoMode ? undefined : {
        label: uploading ? "Saving photo…" : athleteProfile.avatar_url ? "Change profile photo" : "Add a profile photo",
        disabled: uploading,
        error: photoError,
        onPress: () => void choosePhoto()
      }}
      otherRole="coach"
    >
      <GoalRaceCard race={races[0]} onSave={saveRace} />
    </AccountScreen>
  );
}
