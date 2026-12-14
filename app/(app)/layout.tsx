import AppProvider from "@/components/AppProvider";
import DataProvider from "@/components/DataProvider";
import Shell from "@/components/Shell";
import { SheetProvider } from "@/components/Sheets";

// Sheets render inside SheetProvider, so it sits under DataProvider to give them data access.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <DataProvider>
        <SheetProvider>
          <Shell>{children}</Shell>
        </SheetProvider>
      </DataProvider>
    </AppProvider>
  );
}
