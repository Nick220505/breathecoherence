import { SidebarNav } from './sidebar-nav';

export function Sidebar() {
  return (
    <div className="bg-background sticky top-16 z-20 shrink-0 max-md:border-b md:h-[calc(100dvh-4rem)] md:w-56 md:overflow-y-auto md:border-r lg:w-64">
      <SidebarNav />
    </div>
  );
}
