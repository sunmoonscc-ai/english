
'use client';

import { useState, useEffect, useMemo, useCallback, Fragment } from 'react';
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
import { useLoading } from '@/contexts/loading-context';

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
  const { toast } = useToast();
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const { withLoading } = useLoading();
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  const isAdmin = useMemo(() => user?.email?.toLowerCase() === 'admin@gmail.com', [user]);

  const fetchUsers = useCallback(async () => {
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
  }, [toast]);

  useEffect(() => {
    if (loading) return;
    if (!isAdmin) {
      router.replace('/dashboard');
      return;
    }
    fetchUsers();
  }, [user, loading, router, isAdmin, fetchUsers]);

  const runAction = async (actionId: string, fn: () => Promise<void>, loadingMessage: string) => {
    await withLoading(async () => {
      setActionLoading(prev => ({...prev, [actionId]: true}));
      try {
        await fn();
      } finally {
        setActionLoading(prev => ({...prev, [actionId]: false}));
      }
    }, loadingMessage);
  }
  
  const handleApprove = async (studentId: string) => {
    await runAction(`approve-${studentId}`, async () => {
      try {
        const studentDocRef = doc(db, "users", studentId);
        await updateDoc(studentDocRef, {
          retakeRequestStatus: 'approved',
          level: deleteField(),
          levelTest: deleteField(),
        });
        await fetchUsers();
        toast({ title: "Success", description: "Retake request approved. The student can now retake the test." });
      } catch(error) {
        console.error("Error approving request:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not approve the request." });
      }
    }, "Approving request...");
  };

  const handleDecline = async (studentId: string) => {
    await runAction(`decline-${studentId}`, async () => {
      try {
        const studentDocRef = doc(db, "users", studentId);
        await updateDoc(studentDocRef, {
          retakeRequestStatus: 'declined',
        });
        await fetchUsers();
        toast({ title: "Success", description: "Retake request has been declined." });
      } catch (error) {
        console.error("Error declining request:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not decline the request." });
      }
    }, "Declining request...");
  };

  const handleResetPassword = async (targetUser: AppUser) => {
    await runAction(`reset-${targetUser.uid}`, async () => {
      try {
        const result = await resetUserPassword({ uid: targetUser.uid, email: targetUser.email });
        if (!result.success) {
          throw new Error(result.message);
        }
        toast({
          title: 'Password Reset',
          description: `${targetUser.displayName}'s password has been reset to their email address.`,
        });
      } catch(error) {
        console.error('Error resetting password:', error);
        toast({
            variant: 'destructive',
            title: 'Error',
            description: `Could not reset password for ${targetUser.displayName}.`,
        });
      }
    }, `Resetting password for ${targetUser.displayName}...`);
  };

  const handleDeleteUser = async (uid: string) => {
    await runAction(`delete-${uid}`, async () => {
      try {
          const result = await deleteUserInServer({ uid });
          if (result.success) {
              setUsers(prevUsers => prevUsers.filter(u => u.uid !== uid));
              toast({
                  title: "User Deleted",
                  description: "The user has been successfully deleted.",
              });
          } else {
              throw new Error(result.message);
          }
      } catch (error) {
          console.error("Error deleting user:", error);
          toast({ variant: "destructive", title: "Error", description: "Could not delete the user." });
      }
    }, "Deleting user...");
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

      if (valA == null) return 1;
      if (valB == null) return -1;

      if (valA instanceof Timestamp && valB instanceof Timestamp) {
        return sortDirection === 'asc' ? valA.toMillis() - valB.toMillis() : valB.toMillis() - valA.toMillis();
      }

      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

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
            User Management
          </CardTitle>
          <CardDescription>
            View, manage, and take actions on user accounts.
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
                          Name
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                         <Button variant="ghost" onClick={() => handleSort('email')}>
                          Email
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                        <Button variant="ghost" onClick={() => handleSort('job')}>
                          Role
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                      <TableHead>
                        <Button variant="ghost" onClick={() => handleSort('createdAt')}>
                          Joined Date
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedUsers.length > 0 ? (
                      sortedUsers.map((u) => (
                        <Fragment key={u.uid}>
                            <TableRow className={cn(u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : '', 'border-b-0')}>
                                <TableCell className="font-medium">{u.displayName}</TableCell>
                                <TableCell>{u.email}</TableCell>
                                <TableCell className="capitalize">{u.job}</TableCell>
                                <TableCell>{formatDate(u.createdAt)}</TableCell>
                            </TableRow>
                             <TableRow className={cn(u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : '')}>
                                <TableCell colSpan={4} className="py-2">
                                    <div className="flex items-center justify-start gap-2 text-sm pl-2">
                                      <span className="font-semibold">Actions:</span>
                                      {u.retakeRequestStatus === 'pending' ? (
                                          <>
                                              <div className='flex items-center gap-2 text-xs text-muted-foreground'>
                                                  <span className="font-bold">Retake Request:</span>
                                                  {getStatusBadge(u.retakeRequestStatus)}
                                                  <span>{formatDate(u.retakeRequestDate)}</span>
                                              </div>
                                              <Button size="sm" onClick={() => handleApprove(u.uid)} disabled={actionLoading[`approve-${u.uid}`]} className="bg-green-600 hover:bg-green-700 text-white">
                                                {actionLoading[`approve-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                                Approve
                                              </Button>
                                              <Button size="sm" variant="destructive" onClick={() => handleDecline(u.uid)} disabled={actionLoading[`decline-${u.uid}`]}>
                                                {actionLoading[`decline-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                                Decline
                                              </Button>
                                          </>
                                      ) : (
                                          <>
                                              <Button size="sm" variant="outline" onClick={() => handleResetPassword(u)} disabled={actionLoading[`reset-${u.uid}`]}>
                                                  {actionLoading[`reset-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <KeyRound className="mr-2 h-4 w-4" />} 
                                                  Reset Password
                                              </Button>
                                              <AlertDialog>
                                                  <AlertDialogTrigger asChild>
                                                      <Button size="sm" variant="destructive" disabled={u.uid === user.uid || actionLoading[`delete-${u.uid}`]}>
                                                          {actionLoading[`delete-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4" />}
                                                          Delete User
                                                      </Button>
                                                  </AlertDialogTrigger>
                                                  <AlertDialogContent>
                                                      <AlertDialogHeader>
                                                          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                          <AlertDialogDescription>This action cannot be undone. This will permanently delete the user account and all associated data.</AlertDialogDescription>
                                                      </AlertDialogHeader>
                                                      <AlertDialogFooter>
                                                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                          <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                                                      </AlertDialogFooter>
                                                  </AlertDialogContent>
                                              </AlertDialog>
                                          </>
                                      )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        </Fragment>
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
                           <Badge variant={u.job === 'teacher' ? 'destructive' : 'secondary'} className="capitalize">{u.job}</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="text-sm text-muted-foreground">
                          Joined on {formatDate(u.createdAt)}
                        </div>
                         <div className="p-3 bg-muted/50 rounded-lg space-y-3">
                            <p className="font-semibold text-sm">Actions</p>
                            
                             {u.retakeRequestStatus === 'pending' ? (
                                <div className="space-y-2">
                                     <div className="flex justify-between items-center text-sm">
                                        <span className="text-muted-foreground">Retake Request</span>
                                        <span className="font-medium">{formatDate(u.retakeRequestDate)}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-muted-foreground">Status</span>
                                        {getStatusBadge(u.retakeRequestStatus) || <span className="font-medium">N/A</span>}
                                    </div>
                                    <div className="flex gap-2 pt-2">
                                         <Button size="sm" onClick={() => handleApprove(u.uid)} disabled={actionLoading[`approve-${u.uid}`]} className="w-full bg-green-600 hover:bg-green-700 text-white">
                                            {actionLoading[`approve-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                            Approve
                                          </Button>
                                          <Button size="sm" variant="destructive" onClick={() => handleDecline(u.uid)} disabled={actionLoading[`decline-${u.uid}`]} className="w-full">
                                            {actionLoading[`decline-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                            Decline
                                          </Button>
                                    </div>
                                </div>
                              ) : (
                                <div className="flex gap-2">
                                  <Button size="sm" variant="outline" className="w-full" onClick={() => handleResetPassword(u)} disabled={actionLoading[`reset-${u.uid}`]}>
                                      {actionLoading[`reset-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <KeyRound className="mr-2 h-4 w-4" />} 
                                      Reset Password
                                  </Button>
                                  <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                          <Button size="sm" variant="destructive" className="w-full" disabled={u.uid === user.uid || actionLoading[`delete-${u.uid}`]}>
                                              {actionLoading[`delete-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4" />}
                                              Delete
                                          </Button>
                                      </AlertDialogTrigger>
                                       <AlertDialogContent>
                                          <AlertDialogHeader>
                                              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                              <AlertDialogDescription>This action cannot be undone. This will permanently delete the user account and all associated data.</AlertDialogDescription>
                                          </AlertDialogHeader>
                                          <AlertDialogFooter>
                                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                                              <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                                          </AlertDialogFooter>
                                      </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              )}
                        </div>
                      </CardContent>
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
