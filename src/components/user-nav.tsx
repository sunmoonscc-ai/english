
"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { type User } from "@/components/auth-provider";
import Link from "next/link";
import { LogOut, User as UserIcon, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

interface UserNavProps {
  user: User;
  onSignOut: () => void;
  className?: string;
}

export function UserNav({ user, onSignOut, className }: UserNavProps) {
  const capitalize = (s: string | undefined) => {
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const job = capitalize(user.job);

  const jobColorClass =
    job === "Teacher"
      ? "text-red-500"
      : job === "Student"
      ? "text-blue-500"
      : "";

  const displayName = user.displayName || "User";

  return (
    <div className={cn("w-full", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-12 w-full justify-between gap-2 rounded-md px-2 group-data-[collapsible=icon]:h-12 group-data-[collapsible=icon]:w-12 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          >
            <div className="flex items-center gap-2 truncate">
              <UserIcon className="hidden group-data-[collapsible=icon]:block" />
              <div className="flex flex-col truncate text-left group-data-[collapsible=icon]:hidden">
                <div className="truncate text-sm font-medium">
                  {job && (
                    <span className={cn("mr-1", jobColorClass)}>{job}</span>
                  )}
                  <span className="font-bold text-black">{displayName}</span>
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
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">
                 {job && (
                    <span className={cn("mr-1", jobColorClass)}>{job}</span>
                  )}
                  <span className="font-bold text-black">{displayName}</span>
              </p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <Link href="/profile">
              <DropdownMenuItem>
                <UserIcon className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem>
            </Link>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
