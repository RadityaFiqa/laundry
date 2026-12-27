import { type EmployeeRole, employeeRoleSchema } from "@/modules/identity/contract";
import { ROLE_HELP, ROLE_LABEL } from "./labels";

export function RolePicker({ defaultValue }: { defaultValue: EmployeeRole }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 font-semibold text-[15px]">Peran</legend>
      {employeeRoleSchema.options.map((role) => (
        <label
          key={role}
          className="flex min-h-14 items-center gap-3 rounded-md border border-border bg-surface px-3.5 py-2 has-checked:border-primary has-checked:bg-surface-blue"
        >
          <input
            type="radio"
            name="role"
            value={role}
            defaultChecked={role === defaultValue}
            className="size-5 accent-primary"
          />
          <span>
            <span className="block font-semibold text-[15px]">{ROLE_LABEL[role]}</span>
            <span className="block font-medium text-[13px] text-text-muted">{ROLE_HELP[role]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
