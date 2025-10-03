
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
import { Home, History, ClipboardCheck, Edit, Users, MessageCircle, BookMarked, AudioLines } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [version, setVersion] = useState("");

  useEffect(() => {
    const now = new Date();
    setVersion(format(now, "yyyyMMdd_HHmm"));
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return null;
  }
  
  const isTeacher = user.job === 'teacher';
  const isAdmin = user.email?.toLowerCase() === 'admin@gmail.com';

  const navItems = [
    { href: "/dashboard", icon: Home, label: "Dashboard" },
    { href: "/level-test", icon: ClipboardCheck, label: "Level Test" },
    { href: "/learning", icon: MessageCircle, label: "Learning" },
    { href: "/learning-history", icon: History, label: "Learning History" },
    { href: "/level-test/manage", icon: Edit, label: "Manage Level Test", separator: true, adminOnly: true },
    { href: "/learning/manage", icon: BookMarked, label: "Manage Learning", adminOnly: true },
    { href: "/users", icon: Users, label: "Users", adminOnly: true },
    { href: "/speaker-mic", icon: AudioLines, label: "Speaker/Mic", separator: true },
  ];

  const getIsActive = (href: string, currentPath: string) => {
    if (href === '/dashboard') {
        return currentPath === href;
    }
    if (href === '/learning') {
        return currentPath.startsWith('/learning') && !currentPath.startsWith('/learning-history') && !currentPath.startsWith('/learning/manage');
    }
    return currentPath.startsWith(href);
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
           <UserNav user={user} onSignOut={() => router.push('/login')} />
           <SidebarSeparator />
          <SidebarMenu>
            {navItems.map((item) => {
                const disabled = (item.href === '/level-test' || item.href === '/learning') && isTeacher && !isAdmin;
                if (item.adminOnly && !isAdmin) return null;
                if (item.separator && !isAdmin && item.href === '/speaker-mic') {
                  const adminOnlyItems = navItems.filter(i => i.adminOnly);
                  const regularItemsBefore = navItems.slice(0, navItems.findIndex(i => i.href === item.href)).filter(i => !i.adminOnly);
                  if (adminOnlyItems.every(ao => !navItems.slice(0, regularItemsBefore.length).includes(ao))) {
                     // If all admin items are already not rendered, no need for a separator here for non-admins
                  }
                }


                return (
                    <React.Fragment key={item.href}>
                        {item.separator && <SidebarSeparator />}
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                asChild
                                isActive={getIsActive(item.href, pathname)}
                                tooltip={{ children: item.label, side: "right" }}
                                disabled={disabled}
                                aria-disabled={disabled}
                            >
                                <Link href={disabled ? '#' : item.href} onClick={(e) => disabled && e.preventDefault()}>
                                    <item.icon />
                                    <span>{item.label}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </React.Fragment>
                )
            })}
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
