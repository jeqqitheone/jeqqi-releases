import { layoutEditingBuild } from "../../utils/layout-tags.ts";
/** @jsxImportSource react */

interface Tab {
  id: string;
  label: string;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  variant?: "underline" | "pill";
  className?: string;
}

export function Tabs({
  tabs,
  activeTab,
  onTabChange,
  variant = "underline",
  className = "",
}: TabsProps) {
  if (variant === "pill") {
    return (
      <div className={`flex flex-wrap gap-1 ${className}`} data-layout-id={layoutEditingBuild ? "tabs-div-f81e48" : undefined}>
        {tabs.map((t) => (
          <button
            key={t.id} data-layout-context={layoutEditingBuild ? t.id : undefined}
            aria-pressed={activeTab === t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className={`px-3 py-1 text-sm rounded ${
              activeTab === t.id
                ? "bg-gray-800 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
           data-layout-id={layoutEditingBuild ? "tabs-button-f69865" : undefined}>
            {t.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={`flex gap-1 border-b ${className}`} data-layout-id={layoutEditingBuild ? "tabs-div-c20b27" : undefined}>
      {tabs.map((t) => (
        <button
          key={t.id} data-layout-context={layoutEditingBuild ? t.id : undefined}
            aria-pressed={activeTab === t.id}
          type="button"
          onClick={() => onTabChange(t.id)}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
            activeTab === t.id
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
         data-layout-id={layoutEditingBuild ? "tabs-button-711a6b" : undefined}>
          {t.label}
        </button>
      ))}
    </div>
  );
}


