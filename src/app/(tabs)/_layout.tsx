import AppTabs from '@/components/app-tabs';
import { ParkingSearchProvider } from '@/hooks/use-parking-search';

export default function TabLayout() {
  return (
    <ParkingSearchProvider>
      <AppTabs />
    </ParkingSearchProvider>
  );
}
