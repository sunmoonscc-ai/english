
'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, Timestamp, doc, updateDoc, deleteField } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Loader2, Trash2, KeyRound, ArrowUpDown, MoreVertical } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';
import { resetUserPassword, deleteUserInServer } from '@/ai/flows/user-management-flow';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from '@/lib/utils';
import React from 'react';

interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  job: 'student' | 'teacher';
  createdAt: Timestamp;
  retakeRequestStatus?: 'none' | 'pending' | 'approved' | 'declined';
  retakeRequestDate?: Timestamp;
}

type SortKey = 'displayName' | 'email' | 'job' | 'createdAt' | 'retakeRequestDate' | 'retakeRequestStatus';
type SortDirection = 'asc' | 'desc';

const formatDate = (date: any) => {
  if (!date) return 'N/A';
  if (date instanceof Timestamp) {
    return date.toDate().toLocaleString();
  }
  return new Date(date).toLocaleString();
};

export default function UsersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const { toast } = useToast();
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const isAdmin = useMemo(() => user?.email?.toLowerCase() === 'admin@gmail.com', [user]);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    try {
      const querySnapshot = await getDocs(collection(db, 'users'));
      const fetchedUsers = querySnapshot.docs.map(
        (doc) => ({ ...doc.data(), uid: doc.id } as AppUser)
      );
      setUsers(fetchedUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not load users.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, toast]);

  useEffect(() => {
    if (loading) return;
    if (!isAdmin) {
      router.replace('/dashboard');
      return;
    }
    fetchUsers();
  }, [user, loading, router, isAdmin, fetchUsers]);
  
  const handleApprove = async (studentId: string) => {
    setIsProcessing(studentId);
    try {
      const studentDocRef = doc(db, "users", studentId);
      await updateDoc(studentDocRef, {
        retakeRequestStatus: 'approved',
        level: deleteField(),
        levelTest: deleteField(),
      });
      toast({ title: "Success", description: "Retake request approved. The student can now retake the test." });
      fetchUsers(); // Refresh the list
    } catch (error) {
      console.error("Error approving request:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not approve the request." });
    } finally {
      setIsProcessing(null);
    }
  };

  const handleDecline = async (studentId: string) => {
    setIsProcessing(studentId);
    try {
      const studentDocRef = doc(db, "users", studentId);
      await updateDoc(studentDocRef, {
        retakeRequestStatus: 'declined',
      });
      toast({ title: "Success", description: "Retake request has been declined." });
      fetchUsers(); // Refresh the list
    } catch (error) {
      console.error("Error declining request:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not decline the request." });
    } finally {
      setIsProcessing(null);
    }
  };

  const handleResetPassword = async (targetUser: AppUser) => {
    setIsProcessing(targetUser.uid);
    try {
      const result = await resetUserPassword({ uid: targetUser.uid, email: targetUser.email });
      if (result.success) {
        toast({
          title: 'Password Reset',
          description: `${targetUser.displayName}'s password has been reset to their email address.`,
        });
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error resetting password:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: `Could not reset password for ${targetUser.displayName}.`,
      });
    } finally {
      setIsProcessing(null);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    setIsProcessing(uid);
    try {
        const result = await deleteUserInServer({ uid });
        if (result.success) {
            toast({
                title: "User Deleted",
                description: "The user has been successfully deleted.",
            });
            fetchUsers();
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
      console.error("Error deleting user:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not delete the user." });
    } finally {
        setIsProcessing(null);
    }
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };
  
  const getStatusBadge = (status?: string) => {
    if (!status || status === 'none') return null;
    switch(status) {
        case 'pending':
            return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Pending</Badge>;
        case 'approved':
            return <Badge variant="secondary" className="bg-green-100 text-green-800">Approved</Badge>;
        case 'declined':
            return <Badge variant="destructive">Declined</Badge>;
        default:
            return <Badge variant="outline">Unknown</Badge>;
    }
  }

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const valA = a[sortKey as keyof AppUser] as any;
      const valB = b[sortKey as keyof AppUser] as any;

      // Handle Timestamp objects
      if (valA instanceof Timestamp && valB instanceof Timestamp) {
        return sortDirection === 'asc' ? valA.toMillis() - valB.toMillis() : valB.toMillis() - valA.toMillis();
      }

      // Handle undefined/null values
      if (valA == null) return 1;
      if (valB == null) return -1;

      // Handle string comparison
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

      // Fallback for other types
      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      
      return 0;
    });
  }, [users, sortKey, sortDirection]);

  if (loading || !isAdmin) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <CardTitle>
            <Translatable>User Management</Translatable>
          </CardTitle>
          <CardDescription>
            <Translatable>View, manage, and take actions on user accounts.</Translatable>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="mx-auto h-8 w-8 animate-spin" />
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <Button variant="ghost" onClick={() => handleSort('displayName')}>
                          <Translatable>Name</Translatable>
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                         <Button variant="ghost" onClick={() => handleSort('email')}>
                          <Translatable>Email</Translatable>
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                        <Button variant="ghost" onClick={() => handleSort('job')}>
                          <Translatable>Role</Translatable>
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                        <Button variant="ghost" onClick={() => handleSort('createdAt')}>
                          <Translatable>Joined Date</Translatable>
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedUsers.length > 0 ? (
                      sortedUsers.map((u) => (
                        <React.Fragment key={u.uid}>
                          <TableRow className={cn(u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : '')}>
                              <TableCell className="font-medium">{u.displayName}</TableCell>
                              <TableCell>{u.email}</TableCell>
                              <TableCell className="capitalize">{u.job}</TableCell>
                              <TableCell>{formatDate(u.createdAt)}</TableCell>
                          </TableRow>
                          <TableRow className={cn(u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : '')}>
                              <TableCell colSpan={4}>
                                  <div className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                                      <div className="flex items-center gap-6">
                                          <div className="flex flex-col">
                                              <span className="text-xs text-muted-foreground">Retake Request</span>
                                              <span className="font-medium">{formatDate(u.retakeRequestDate)}</span>
                                          </div>
                                          <div className="flex flex-col">
                                              <span className="text-xs text-muted-foreground">Status</span>
                                              <div className="font-medium">{getStatusBadge(u.retakeRequestStatus) || "N/A"}</div>
                                          </div>
                                      </div>
                                      <div className="space-x-2">
                                          {isProcessing === u.uid ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> :
                                              u.retakeRequestStatus === 'pending' ? (
                                              <>
                                                  <Button
                                                  size="sm"
                                                  onClick={() => handleApprove(u.uid)}
                                                  className="bg-green-600 hover:bg-green-700 text-white"
                                                  >
                                                  <Translatable>Approve</Translatable>
                                                  </Button>
                                                  <Button
                                                  size="sm"
                                                  variant="destructive"
                                                  onClick={() => handleDecline(u.uid)}
                                                  >
                                                  <Translatable>Decline</Translatable>
                                                  </Button>
                                              </>
                                              ) : (
                                              <>
                                                  <Button
                                                  size="sm"
                                                  variant="outline"
                                                  onClick={() => handleResetPassword(u)}
                                                  >
                                                  <KeyRound className="mr-2 h-4 w-4" />
                                                  <Translatable>Reset Password</Translatable>
                                                  </Button>
                                                  <AlertDialog>
                                                      <AlertDialogTrigger asChild>
                                                          <Button
                                                              size="sm"
                                                              variant="destructive"
                                                              disabled={u.uid === user.uid}
                                                          >
                                                              <Trash2 className="mr-2 h-4 w-4" />
                                                              <Translatable>Delete</Translatable>
                                                          </Button>
                                                      </AlertDialogTrigger>
                                                      <AlertDialogContent>
                                                          <AlertDialogHeader>
                                                              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                              <AlertDialogDescription>
                                                                  This action cannot be undone. This will permanently delete the user account and all associated data.
                                                              </AlertDialogDescription>
                                                          </AlertDialogHeader>
                                                          <AlertDialogFooter>
                                                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                              <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">
                                                              Delete
                                                              </AlertDialogAction>
                                                          </AlertDialogFooter>
                                                      </AlertDialogContent>
                                                  </AlertDialog>
                                              </>
                                          )}
                                      </div>
                                  </div>
                              </TableCell>
                          </TableRow>
                        </React.Fragment>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center h-24">
                          No users found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              
              {/* Mobile Card View */}
              <div className="grid grid-cols-1 gap-4 md:hidden">
                {sortedUsers.length > 0 ? (
                  sortedUsers.map(u => (
                    <Card key={u.uid} className={cn("w-full", u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : '')}>
                      <CardHeader>
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle>{u.displayName}</CardTitle>
                            <CardDescription>{u.email}</CardDescription>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-5 w-5" />
                              </Button>
                            </DropdownMenuTrigger>
                             <DropdownMenuContent align="end">
                              {u.retakeRequestStatus === 'pending' ? (
                                <>
                                  <DropdownMenuItem onClick={() => handleApprove(u.uid)} className="text-green-600 focus:text-green-700">Approve Request</DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleDecline(u.uid)} className="text-red-600 focus:text-red-700">Decline Request</DropdownMenuItem>
                                </>
                              ) : (
                                <>
                                  <DropdownMenuItem onClick={() => handleResetPassword(u)}>Reset Password</DropdownMenuItem>
                                  <AlertDialogTrigger asChild>
                                    <DropdownMenuItem onSelect={(e) => e.preventDefault()} disabled={u.uid === user.uid} className="text-red-600 focus:text-red-700">Delete User</DropdownMenuItem>
                                  </AlertDialogTrigger>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-muted-foreground">Role</span>
                          <span className="font-medium capitalize">{u.job}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-muted-foreground">Joined</span>
                          <span className="font-medium">{formatDate(u.createdAt)}</span>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-lg space-y-3">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">Retake Request</span>
                            <span className="font-medium">{formatDate(u.retakeRequestDate)}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">Status</span>
                            {getStatusBadge(u.retakeRequestStatus) || <span className="font-medium">N/A</span>}
                          </div>
                        </div>
                        
                         {isProcessing === u.uid && 
                          <div className="flex justify-center pt-4">
                            <Loader2 className="h-6 w-6 animate-spin" />
                          </div>
                        }
                        
                      </CardContent>
                      <AlertDialog>
                          <AlertDialogContent>
                              <AlertDialogHeader>
                                  <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                      This action cannot be undone. This will permanently delete the user account and all associated data.
                                  </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">
                                  Delete
                                  </AlertDialogAction>
                              </AlertDialogFooter>
                          </AlertDialogContent>
                      </AlertDialog>
                    </Card>
                  ))
                ) : (
                  <p className="text-center text-muted-foreground py-10">No users found.</p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
