
"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarInset,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { UserNav } from "@/components/user-nav";
import { Logo } from "@/components/logo";
import { Home, History, Loader2, ClipboardCheck, BookOpen, Edit, Users } from "lucide-react";
import { Translatable } from "@/components/translatable";
import { format } from "date-fns";
import { useLoading } from "@/hooks/use-loading";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const { showLoading } = useLoading();
  const router = useRouter();
  const pathname = usePathname();
  const [version, setVersion] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);
  
  useEffect(() => {
    const now = new Date();
    setVersion(format(now, "yyyyMMdd_HHmm"));
  }, []);

  if (loading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  const allNavItems = [
    // Common items
    { href: "/dashboard", icon: Home, label: "Dashboard", adminOnly: false, userOnly: true },
    { href: "/level-test", icon: ClipboardCheck, label: "Level Test", adminOnly: false, userOnly: true },
    { href: "/learning", icon: BookOpen, label: "Learning", adminOnly: false, userOnly: true },
    { href: "/learning-history", icon: History, label: "Learning History", adminOnly: false, userOnly: true },
    // Admin items
    { href: "/manage-learning", icon: BookOpen, label: "Manage Learning", adminOnly: true, userOnly: false, separator: true },
    { href: "/level-test/manage", icon: Edit, label: "Manage Questions", adminOnly: true, userOnly: false },
    { href: "/users", icon: Users, label: "Users", adminOnly: true, userOnly: false },
  ];

  const visibleNavItems = allNavItems.filter(item => {
      if (isAdmin) return item.adminOnly || !item.userOnly;
      return !item.adminOnly;
  });

  const handleMenuClick = (href: string) => {
    if (pathname !== href) {
        showLoading("페이지 이동 중...");
    }
  };

  return (
    <SidebarProvider>
      <Sidebar className="print:hidden">
        <SidebarHeader>
          <div className="flex h-10 items-center justify-between">
            <div className="group-data-[collapsible=icon]:hidden">
              <Logo />
            </div>
            <SidebarTrigger />
          </div>
        </SidebarHeader>
        <SidebarContent>
           <UserNav user={user} onSignOut={signOut} />
           <SidebarSeparator />
          <SidebarMenu>
            {visibleNavItems.map((item) => (
                <React.Fragment key={item.href}>
                    {item.separator && <SidebarSeparator />}
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            asChild
                            isActive={pathname === item.href}
                            tooltip={{ children: item.label, side: "right" }}
                            onClick={() => handleMenuClick(item.href)}
                        >
                            <Link href={item.href}>
                                <item.icon />
                                <Translatable as="span">{item.label}</Translatable>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </React.Fragment>
            ))}
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
            <SidebarSeparator />
            <div className="p-2 text-center text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
              ver. {version}
            </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
