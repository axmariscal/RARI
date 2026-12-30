import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import type { Athlete } from "@/types";
import { supabase } from "@/lib/supabase";

interface Props {
  athlete: Athlete;
  className: string;
  textClassName?: string;
}

const avatarColors = ["bg-avatar-1", "bg-avatar-2", "bg-avatar-3", "bg-avatar-4"];

export function AthleteAvatar({ athlete, className, textClassName = "text-lg" }: Props) {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const initials = athlete.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const colorIndex = athlete.name.charCodeAt(0) % avatarColors.length;

  useEffect(() => {
    let active = true;
    const resolveImage = async () => {
      if (!athlete.avatar_url) {
        setImageUri(null);
        return;
      }
      if (/^https?:\/\//i.test(athlete.avatar_url)) {
        setImageUri(athlete.avatar_url);
        return;
      }
      if (!supabase) {
        setImageUri(null);
        return;
      }

      try {
        const { data, error } = await supabase.storage
          .from("athlete-avatars")
          .createSignedUrl(athlete.avatar_url, 3600);
        if (active) setImageUri(error ? null : data.signedUrl);
      } catch {
        if (active) setImageUri(null);
      }
    };

    void resolveImage();
    return () => {
      active = false;
    };
  }, [athlete.avatar_url]);

  return imageUri ? (
    <Image source={{ uri: imageUri }} className={`rounded-full ${className}`} accessibilityLabel={`${athlete.name}'s profile photo`} />
  ) : (
    <View className={`items-center justify-center rounded-full ${avatarColors[colorIndex]} ${className}`}>
      <Text maxFontSizeMultiplier={1.3} className={`font-bold text-ink ${textClassName}`}>{initials}</Text>
    </View>
  );
}
