import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { supabase } from "@/lib/supabase";

const MAX_AVATAR_BYTES = 1024 * 1024;
const AVATAR_BUCKET = "athlete-avatars";

export async function uploadCompressedAvatar(path: string, uri: string, width: number, height: number): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured.");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error("The selected photo has invalid dimensions.");
  }

  const cropSize = Math.min(width, height);
  const cropOriginX = Math.floor((width - cropSize) / 2);
  const cropOriginY = Math.floor((height - cropSize) / 2);
  const image = await ImageManipulator.manipulate(uri)
    .crop({ originX: cropOriginX, originY: cropOriginY, width: cropSize, height: cropSize })
    .resize({ width: 512, height: 512 })
    .renderAsync();
  const compressed = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  const response = await fetch(compressed.uri);
  if (!response.ok) throw new Error("Unable to read the processed photo.");
  const imageData = await response.arrayBuffer();
  if (imageData.byteLength > MAX_AVATAR_BYTES) {
    throw new Error("The compressed photo is too large. Choose a different image.");
  }

  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, imageData, {
      cacheControl: "3600",
      contentType: "image/jpeg",
      upsert: false
    });
  if (error) throw error;
}
