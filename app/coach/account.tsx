import { AccountScreen } from "@/components/account/AccountScreen";
import { useAppData } from "@/lib/AppContext";

export default function CoachAccount() {
  const { session, demoMode } = useAppData();
  return <AccountScreen name="Coach" detail={demoMode ? "Demo mode. Changes stay on this device." : session?.user.email} otherRole="athlete" />;
}
