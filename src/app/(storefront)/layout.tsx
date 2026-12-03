import { StorefrontCartProvider } from "@/components/storefront/cart-context";
import { StorefrontShell } from "@/components/storefront/storefront-shell";

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StorefrontCartProvider>
      <StorefrontShell>{children}</StorefrontShell>
    </StorefrontCartProvider>
  );
}
