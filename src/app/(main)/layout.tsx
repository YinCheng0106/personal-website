import { showPhotos } from "@/lib/photo-collection";
import { MotionFeatures } from "@/components/app/motion-features";
import AppHeader from "@/components/app/appHeader";
import AppFooter from "@/components/app/appFooter";

export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <MotionFeatures>
      <a
        href="#main-content"
        className="bg-background text-foreground outline-primary fixed top-3 left-3 z-50 -translate-y-[200%] rounded-md px-4 py-2 focus:translate-y-0 focus:outline-2 focus:outline-offset-2"
      >
        跳至主要內容
      </a>
      <AppHeader showPhotos={showPhotos} />
      <main
        id="main-content"
        tabIndex={-1}
        className="container mx-auto min-h-screen px-4 py-8"
      >
        {children}
      </main>
      <AppFooter />
    </MotionFeatures>
  );
}
