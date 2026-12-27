import type { EmployeeRole } from "@/modules/identity/contract";
import { CheckList } from "@/shared/ui/check-list";
import { Segmented } from "@/shared/ui/segmented";
import { ROLE_HELP, ROLE_LABEL } from "./labels";

export type Access = { role: EmployeeRole; shopIds: string[] };

/** What someone may do, and in which branches. */
export function AccessPicker({
  title,
  value,
  shops,
  onChange,
}: {
  title: string;
  value: Access;
  shops: { id: string; name: string }[];
  onChange: (value: Access) => void;
}) {
  return (
    <>
      <div>
        <h2 className="mb-2 font-semibold text-lg">{title}</h2>
        <Segmented<EmployeeRole>
          label={title}
          value={value.role}
          options={(["operator", "cashier", "owner"] as const).map((role) => ({
            value: role,
            label: ROLE_LABEL[role],
          }))}
          onChange={(role) => onChange({ ...value, role })}
        />
        <p className="mt-2 font-medium text-[13px] text-text-muted">{ROLE_HELP[value.role]}</p>
      </div>
      {value.role !== "owner" && (
        <CheckList
          label="Cabang"
          options={shops.map(({ id, name }) => ({ value: id, label: name }))}
          value={value.shopIds}
          onChange={(shopIds) => onChange({ ...value, shopIds })}
        />
      )}
    </>
  );
}

export const isComplete = ({ role, shopIds }: Access) => role === "owner" || shopIds.length > 0;
