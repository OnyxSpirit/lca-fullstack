import { useState, type ReactNode } from "react";
import { Tabs } from "../../components/ui/Tabs";

type Subtab = { id: string; label: string; content: ReactNode };

export function AccountingSubtabs({ sections }: { sections: Subtab[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");

  return (
    <div className="space-y-4">
      <Tabs
        tabs={sections.map(({ id, label }) => ({ id, label }))}
        activeTab={active}
        onChange={setActive}
        accent="lca"
        className="rounded-t-lg bg-slate-50 px-3 [&_[role=tab]]:py-2"
      />
      {sections.map(({ id, label, content }) => (
        <section key={id} role="tabpanel" aria-label={label} hidden={active !== id}>
          {content}
        </section>
      ))}
    </div>
  );
}
