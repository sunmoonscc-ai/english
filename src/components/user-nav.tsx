
"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { type User } from "@/components/auth-provider";
import Link from "next/link";
import { LogOut, User as UserIcon, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLoading } from "@/contexts/loading-context";

interface UserNavProps {
  user: User;
  onSignOut: () => void;
  className?: string;
}

export function UserNav({ user, onSignOut, className }: UserNavProps) {
  const { showLoading } = useLoading();
  const capitalize = (s: string | undefined) => {
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const job = user.job ? capitalize(user.job) : "ETC";

  const jobElement = () => {
    if (job === "Teacher") {
      return <span className="mr-1 text-red-500">{job}</span>;
    } else if (job === "Student") {
      return <span className="mr-1 text-blue-500">{job}</span>;
    }
    return <span className="mr-1 rounded bg-black px-1.5 py-0.5 text-xs font-semibold text-yellow-300">ETC</span>;
  }

  const displayName = user.displayName || "User";

  return (
    <div className={cn("w-full", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-12 w-full justify-between gap-2 rounded-md px-2 hover:bg-sidebar-accent hover:text-sidebar-foreground active:bg-sidebar-accent group-data-[collapsible=icon]:h-12 group-data-[collapsible=icon]:w-12 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          >
            <div className="flex items-center gap-2 truncate">
              <UserIcon className="hidden group-data-[collapsible=icon]:block" />
              <div className="flex flex-col truncate text-left group-data-[collapsible=icon]:hidden">
                <div className="truncate text-sm font-medium">
                  {jobElement()}
                  <span className="font-bold">{displayName}</span>
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </div>
             <MoreHorizontal className="shrink-0 group-data-[collapsible=icon]:hidden" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuGroup>
            <Link href="/profile" onClick={() => showLoading()}>
              <DropdownMenuItem className="cursor-pointer focus:bg-sidebar-accent focus:text-sidebar-accent-foreground">
                <UserIcon className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem>
            </Link>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onSignOut} className="cursor-pointer focus:bg-sidebar-accent focus:text-sidebar-accent-foreground">
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
