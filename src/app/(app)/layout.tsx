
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
import { Home, History, Loader2, ClipboardCheck, BookOpen, Edit, CheckSquare, Users, BotMessageSquare } from "lucide-react";
import { Translatable } from "@/components/translatable";
import { format } from "date-fns";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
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

  const navItems = [
    { href: "/dashboard", icon: Home, label: "Dashboard" },
    { href: "/level-test", icon: ClipboardCheck, label: "Level Test", adminOnly: false },
    { href: "/learning", icon: BookOpen, label: "Learning", adminOnly: false },
    { href: "/learning-history", icon: History, label: "Learning History", adminOnly: false },
  ];
  
  const adminNavItems = [
      { href: "/manage-learning", icon: BotMessageSquare, label: "Manage Learning" },
      { href: "/level-test/manage", icon: Edit, label: "Manage Questions" },
      { href: "/users", icon: Users, label: "Users" },
  ]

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
            {navItems.map((item) => {
              const isExactlyActive = pathname === item.href;
              const isDisabled = isAdmin && !item.adminOnly;

              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isExactlyActive}
                    tooltip={{ children: item.label, side: "right" }}
                    disabled={isDisabled}
                  >
                    <Link href={isDisabled ? "#" : item.href} aria-disabled={isDisabled} tabIndex={isDisabled ? -1 : undefined}>
                      <item.icon />
                      <Translatable as="span">{item.label}</Translatable>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
          {isAdmin && (
            <>
                <SidebarSeparator />
                <SidebarMenu>
                    {adminNavItems.map((item) => {
                        const isExactlyActive = pathname === item.href;
                        return (
                            <SidebarMenuItem key={item.href}>
                                <SidebarMenuButton
                                    asChild
                                    isActive={isExactlyActive}
                                    tooltip={{ children: item.label, side: "right" }}
                                >
                                    <Link href={item.href}>
                                        <item.icon />
                                        <Translatable as="span">{item.label}</Translatable>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        );
                    })}
                </SidebarMenu>
            </>
          )}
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
