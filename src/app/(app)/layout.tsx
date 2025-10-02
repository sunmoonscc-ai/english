
"use client";

import React, { useEffect, useState } from "react";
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
import { Home, History, ClipboardCheck, BookOpen, Edit, Users } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { useLoading } from "@/contexts/loading-context";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [version, setVersion] = useState("");
  const { showLoading } = useLoading();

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
    return null;
  }
  
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  const navItems = [
    { href: "/dashboard", icon: Home, label: "Dashboard" },
    { href: "/level-test", icon: ClipboardCheck, label: "Level Test" },
    { href: "/learning", icon: BookOpen, label: "Learning" },
    { href: "/learning-history", icon: History, label: "Learning History" },
  ];

  const adminNavItems = [
    { href: "/manage-learning", icon: BookOpen, label: "Manage Learning", separator: true },
    { href: "/level-test/manage", icon: Edit, label: "Manage Questions" },
    { href: "/users", icon: Users, label: "Users" },
  ];

  const visibleNavItems = isAdmin ? [...navItems, ...adminNavItems] : navItems;
  
  const isManageActive = pathname.startsWith('/level-test/manage');

  const handleLinkClick = (href: string) => {
    if (href !== pathname) {
      showLoading();
    }
  }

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
                            isActive={item.href === '/level-test/manage' ? isManageActive : pathname === item.href}
                            tooltip={{ children: item.label, side: "right" }}
                            onClick={() => handleLinkClick(item.href)}
                        >
                            <Link href={item.href}>
                                <item.icon />
                                <span>{item.label}</span>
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
