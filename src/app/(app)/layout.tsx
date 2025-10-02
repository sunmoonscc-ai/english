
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
    { href: "/dashboard", icon: Home, label: "Dashboard", disabled: false },
    { href: "/level-test", icon: ClipboardCheck, label: "Level Test", disabled: isTeacher && !isAdmin },
    { href: "/learning", icon: BookOpen, label: "Learning", disabled: isTeacher && !isAdmin },
    { href: "/learning-history", icon: History, label: "Learning History", disabled: false },
  ];

  const adminNavItems = [
    { href: "/manage-learning", icon: BookOpen, label: "Manage Learning", separator: true, disabled: false },
    { href: "/level-test/manage", icon: Edit, label: "Manage Questions", disabled: false },
    { href: "/users", icon: Users, label: "Users", disabled: false },
  ];

  const visibleNavItems = isAdmin ? [...navItems, ...adminNavItems] : navItems;
  
  const isManageActive = pathname.startsWith('/level-test/manage');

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
            {visibleNavItems.map((item) => (
                <React.Fragment key={item.href}>
                    {item.separator && <SidebarSeparator />}
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            asChild
                            isActive={item.href === '/level-test/manage' ? isManageActive : pathname === item.href}
                            tooltip={{ children: item.label, side: "right" }}
                            disabled={item.disabled}
                            aria-disabled={item.disabled}
                        >
                            <Link href={item.disabled ? '#' : item.href} onClick={(e) => item.disabled && e.preventDefault()}>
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
