import type { ComponentProps } from 'react';

// Full navigation lets the server recheck the session on each admin route.
// Client navigation in vinext failed when opening the recovery form.
export default function DocumentLink(props: ComponentProps<'a'>) {
  return <a {...props} />;
}
