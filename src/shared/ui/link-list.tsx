import { LinkRow } from "./link-row";
import { Card } from "./screen";

export function LinkList({ items }: { items: { href: string; title: string; detail: string }[] }) {
  return (
    <Card flush>
      <ul>
        {items.map((item) => (
          <LinkRow key={item.href} {...item} />
        ))}
      </ul>
    </Card>
  );
}
